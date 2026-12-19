import { getSql, q } from "./db";
import { isLang, makeT } from "./i18n";
import { audit } from "./security";
import { button, layout, sendEmail } from "./email";
import { appUrl } from "./utils";
import { checkTransaction } from "./flexpay";
import { flexpayAmount, formatMoney, type Currency } from "./money";

// Règle d'or : seule CETTE fonction (côté serveur) peut passer une commande à « payée »,
// et uniquement après avoir interrogé FlexPay directement (le callback seul ne suffit jamais).

export interface OrderRow {
  id: string;
  user_id: string;
  reference: string;
  flexpay_order_number: string | null;
  saspay_session_id?: string | null;
  amount: number;
  currency: Currency;
  status: "pending" | "paid" | "failed" | "cancelled" | "refunded";
  created_at: Date;
}

export async function markOrderPaid(orderId: string, providerRef?: string) {
  const sql = getSql();
  await sql.transaction([
    sql`UPDATE orders
        SET status = 'paid', paid_at = COALESCE(paid_at, now()), provider_reference = COALESCE(${providerRef ?? null}, provider_reference)
        WHERE id = ${orderId} AND status IN ('pending','failed','cancelled')`,
    sql`UPDATE invitations i SET status = 'draft', tier = o.tier, guest_limit = o.guest_limit, updated_at = now()
        FROM orders o
        WHERE o.id = ${orderId} AND o.status = 'paid' AND i.order_id = o.id AND i.status IN ('awaiting_payment','unpaid')`,
  ]);
  await audit("system", "order.paid", "order", orderId);
  // Paiement tardif d'une ancienne tentative : la commande n'est plus rattachée à une invitation, l'administration doit le voir.
  const linked = await q<{ id: string }>`SELECT id FROM invitations WHERE order_id = ${orderId}`;
  if (!linked[0]) await audit("system", "order.paid_orphan", "order", orderId);
  await sendReceipt(orderId);
}

/** Reçu par e-mail, une seule fois : le marqueur est posé avant l'envoi (un échec d'envoi ne bloque jamais le paiement). */
async function sendReceipt(orderId: string) {
  try {
    const claimed = await q<{ id: string }>`
      INSERT INTO audit_log (actor, action, entity, entity_id) SELECT 'system', 'order.receipt_sent', 'order', ${orderId}
      WHERE NOT EXISTS (SELECT 1 FROM audit_log WHERE action = 'order.receipt_sent' AND entity_id = ${orderId}) RETURNING id::text AS id`;
    if (!claimed[0]) return;
    const r = await q<{ email: string; name: string; amount: number; currency: Currency; reference: string; invitation_id: string | null; lang: string | null }>`
      SELECT u.email, u.name, u.lang, o.amount, o.currency, o.reference, (SELECT i.id FROM invitations i WHERE i.order_id = o.id) AS invitation_id
      FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ${orderId} AND o.status = 'paid'`;
    const o = r[0];
    if (!o) return;
    const safeName = o.name.replace(/[<>&"']/g, "");
    const lang = isLang(o.lang) ? o.lang : "fr";
    const t = makeT(lang);
    await sendEmail(
      o.email,
      t("Votre paiement est confirmé", "Your payment is confirmed"),
      layout(
        t("Paiement confirmé", "Payment confirmed"),
        `<p>${t(`Merci ${safeName}. Nous avons bien reçu`, `Thank you ${safeName}. We have received`)} <strong>${formatMoney(o.amount, o.currency, lang)}</strong> (${t("réf.", "ref.")} ${o.reference}).</p><p>${t("Votre invitation est prête à personnaliser.", "Your invitation is ready to customize.")}</p>${button(o.invitation_id ? `${appUrl()}/tableau-de-bord/${o.invitation_id}` : `${appUrl()}/tableau-de-bord`, t("Personnaliser mon invitation", "Customize my invitation"))}`,
        lang,
      ),
    );
  } catch (e) {
    console.error("[receipt]", e);
  }
}

export async function markOrderFailed(orderId: string) {
  await q`UPDATE orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
  await audit("system", "order.failed", "order", orderId);
}

/**
 * Réconcilie une commande avec FlexPay.
 * @param allowFail  true uniquement depuis le callback (un « statut 1 » n'est pas fiable pour un paiement encore en cours).
 */
export async function settleOrder(
  order: OrderRow,
  opts: { orderNumber?: string; allowFail?: boolean } = {},
): Promise<OrderRow["status"]> {
  if (order.status === "paid") return "paid";

  if (order.saspay_session_id) {
    const { settleSaspayOrder } = await import("./saspay");
    return (await settleSaspayOrder({ id: order.id, saspay_session_id: order.saspay_session_id, amount: order.amount, currency: order.currency, status: order.status }, opts.allowFail ?? true)) as OrderRow["status"];
  }

  const orderNumber = order.flexpay_order_number ?? opts.orderNumber;
  if (!orderNumber) return order.status;

  // Rattache le numéro de commande FlexPay (cas du paiement par carte, connu seulement au callback)
  if (!order.flexpay_order_number && opts.orderNumber) {
    await q`UPDATE orders SET flexpay_order_number = ${opts.orderNumber}
            WHERE id = ${order.id} AND flexpay_order_number IS NULL`;
  }

  const tx = await checkTransaction(orderNumber);
  if (!tx) return order.status;

  if (tx.reference && tx.reference !== order.reference) {
    await audit("system", "order.reference_mismatch", "order", order.id, { orderNumber, got: tx.reference });
    return order.status;
  }

  if (tx.status === 0) {
    const expected = flexpayAmount(order.amount, order.currency);
    const currencyOk = !tx.currency || tx.currency === order.currency;
    const amountOk = tx.amount === undefined || tx.amount + 0.0001 >= expected;
    if (!currencyOk || !amountOk) {
      await audit("system", "order.amount_mismatch", "order", order.id, { expected, tx });
      return order.status;
    }
    await markOrderPaid(order.id);
    return "paid";
  }

  if (tx.status === 1 && opts.allowFail) {
    await markOrderFailed(order.id);
    return "failed";
  }
  return order.status;
}
