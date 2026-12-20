import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { getCategory, priceUsdCents, TIER_INFO } from "@/lib/catalog";
import { enforceTierLimits, sampleTitles } from "@/lib/content";
import { getSql, q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation, parseStoredContent, todayKinshasa } from "@/lib/invitations";
import { toMinorAmount } from "@/lib/money";
import { settleOrder, type OrderRow } from "@/lib/orders";
import { createCheckout, isSaspay, saspayUserMessage } from "@/lib/saspay";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { loadCatalog } from "@/lib/settings";
import { isTestPayments } from "@/lib/testmode";
import { appUrl } from "@/lib/utils";

const schema = z.object({ currency: z.enum(["USD", "CDF"]), method: z.enum(["card", "test"]).default("card") });

// Démarre le paiement d'un brouillon : le prix est calculé ICI (jamais envoyé par l'app), puis la commande est créée.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-pay:${user.id}`, 10, 3600);
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  if (inv.status !== "unpaid") throw new HttpError(409, t("Cette invitation est déjà payée", "This invitation is already paid"));

  const body = schema.parse(await readJson(req));
  const saspay = isSaspay();
  if (body.method === "test" && (saspay || !isTestPayments())) throw new HttpError(403, t("Le mode test est désactivé", "Test mode is disabled"));
  if (body.method === "card" && !saspay) throw new HttpError(503, t("Le paiement n'est pas encore disponible.", "Payment is not available yet."));

  // Une tentative précédente encore ouverte : on la relit auprès du prestataire avant d'en créer une autre.
  if (inv.order_id) {
    const old = await q<OrderRow>`
      SELECT id, user_id, reference, flexpay_order_number, saspay_session_id, amount, currency, status, created_at
      FROM orders WHERE id = ${inv.order_id} AND user_id = ${user.id}`;
    if (old[0]?.status === "pending") {
      let status: OrderRow["status"] = "pending";
      try { status = await settleOrder(old[0]); } catch { /* le prestataire ne répond pas : on considère la tentative abandonnée */ }
      if (status === "paid") return json({ orderId: old[0].id, paid: true });
      await q`UPDATE orders SET status = 'cancelled' WHERE id = ${old[0].id} AND status = 'pending'`;
    }
  }

  const settings = await loadCatalog();
  const content = parseStoredContent(inv.content);
  const category = getCategory(inv.category);
  if (!category) throw new HttpError(400, t("Catégorie inconnue", "Unknown category"));
  if (!content.title || sampleTitles(inv.category as never).includes(content.title)) {
    throw new HttpError(400, t(`Remplacez le titre d'exemple « ${content.title} » par vos noms avant de payer.`, `Replace the sample title "${content.title}" with your own names before paying.`), "incomplete");
  }
  if (!content.date) throw new HttpError(400, t("Indiquez la date de l'événement", "Enter the event date"), "incomplete");
  if (!content.venueName) throw new HttpError(400, t("Indiquez le lieu de l'événement", "Enter the event venue"), "incomplete");
  if (content.date < todayKinshasa()) throw new HttpError(400, t("La date de l'événement est déjà passée", "The event date has already passed"), "incomplete");
  try {
    enforceTierLimits(content, inv.tier, t.lang);
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : t("Limites de la formule dépassées", "Plan limits exceeded"));
  }
  if (!settings.guestLimits.includes(inv.guest_limit)) throw new HttpError(400, t("Nombre d'invités non proposé", "Guest count not offered"));

  const usdCents = priceUsdCents(inv.category as never, inv.tier, inv.guest_limit);
  const amount = toMinorAmount(usdCents, body.currency);
  const orderId = randomUUID();
  const reference = `AE-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`.toUpperCase();

  const sql = getSql();
  await sql.transaction([
    sql`INSERT INTO orders (id, user_id, template_id, category, tier, guest_limit, amount_usd_cents, currency, amount, payment_method, phone, reference)
        VALUES (${orderId}, ${user.id}, ${inv.template_id}, ${inv.category}, ${inv.tier}, ${inv.guest_limit}, ${usdCents}, ${body.currency}, ${amount}, ${body.method}, ${null}, ${reference})`,
    sql`UPDATE invitations SET order_id = ${orderId}, updated_at = now() WHERE id = ${inv.id} AND user_id = ${user.id} AND status = 'unpaid'`,
  ]);
  await audit(user.id, "order.created", "order", orderId, { tier: inv.tier, category: inv.category, guests: inv.guest_limit, currency: body.currency, invitation: inv.id });

  if (body.method === "test") return json({ orderId, next: `/acheter/simulation?order=${orderId}` });

  try {
    const s = await createCheckout({
      amountMinor: amount,
      currency: body.currency,
      description: t(
        `Invitation ${category.label} (${TIER_INFO[inv.tier].label}, ${inv.guest_limit} invités) - Aliko Event`,
        `${td(t.lang, category.label)} invitation (${td(t.lang, TIER_INFO[inv.tier].label)}, ${inv.guest_limit} guests) - Aliko Event`,
      ),
      email: user.email,
      name: user.name,
      returnUrl: `${appUrl()}/acheter/retour?order=${orderId}`,
    });
    await q`UPDATE orders SET saspay_session_id = ${s.id} WHERE id = ${orderId}`;
    return json({ orderId, redirectUrl: s.url });
  } catch (e) {
    await q`UPDATE orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
    await audit(user.id, "order.provider_error", "order", orderId, { message: e instanceof Error ? e.message : String(e) });
    throw new HttpError(502, saspayUserMessage(e, t("Le service de paiement est momentanément indisponible. Réessayez.", "The payment service is temporarily unavailable. Please try again.")));
  }
});
