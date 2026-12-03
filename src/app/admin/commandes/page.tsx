import { Check, RefreshCw, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fmtDateTime, likeOf, PAGE_SIZE, pageOf } from "@/lib/admin";
import { getCategory } from "@/lib/catalog";
import { q } from "@/lib/db";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { formatMoney } from "@/lib/money";
import { updateOrder } from "../actions";
import { ConfirmButton } from "../confirm-button";
import { Filters, orderStatus, PageTitle, Pager, StatusBadge } from "../ui";

type SP = { q?: string; status?: string; page?: string };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const t = await getT();
  const ORDER_STATUS = orderStatus(t);
  const sp = await searchParams;
  const like = likeOf(sp.q);
  const status = Object.prototype.hasOwnProperty.call(ORDER_STATUS, sp.status ?? "") ? sp.status! : "";
  const page = pageOf(sp.page);

  const [rows, count] = await Promise.all([
    q<{
      id: string; reference: string; status: string; amount: number; currency: "USD" | "CDF"; amount_usd_cents: number;
      payment_method: string; category: string; tier: string; guest_limit: number; created_at: string; paid_at: string | null;
      flexpay_order_number: string | null; email: string; name: string; invitation_deleted_at: string | null;
    }>`
      SELECT o.id, o.reference, o.status, o.amount, o.currency, o.amount_usd_cents, o.payment_method, o.category, o.tier, o.guest_limit,
             o.created_at, o.paid_at, o.flexpay_order_number, o.invitation_deleted_at, u.email, u.name
      FROM orders o JOIN users u ON u.id = o.user_id
      WHERE (${status} = '' OR o.status = ${status})
        AND (${like} = '' OR o.reference ILIKE ${like} OR u.email ILIKE ${like} OR u.name ILIKE ${like})
      ORDER BY o.created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    q<{ n: number }>`
      SELECT count(*)::int AS n FROM orders o JOIN users u ON u.id = o.user_id
      WHERE (${status} = '' OR o.status = ${status})
        AND (${like} = '' OR o.reference ILIKE ${like} OR u.email ILIKE ${like} OR u.name ILIKE ${like})`,
  ]);

  return (
    <>
      <PageTitle title={t("Commandes", "Orders")} hint={t("Paiements, vérification auprès de FlexPay et remboursements.", "Payments, FlexPay verification and refunds.")} />
      <Filters q={sp.q} status={status} placeholder={t("Référence, e-mail ou nom", "Reference, email or name")} options={Object.entries(ORDER_STATUS).map(([value, v]) => ({ value, label: v.label }))} />

      {rows.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucune commande ne correspond.", "No matching orders.")}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((o) => (
            <li key={o.id} className="bg-card rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{o.name} <span className="text-muted-foreground font-normal">· {o.email}</span></p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {getCategory(o.category) ? td(t.lang, getCategory(o.category)!.label) : o.category} · {o.tier} · {t(`${o.guest_limit} invités`, `${o.guest_limit} guests`)} · {o.payment_method === "test" ? t("test", "test") : o.payment_method === "card" ? t("carte", "card") : "Mobile Money"}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    <span className="font-mono">{o.reference}</span> · {t("créée", "created")} {fmtDateTime(o.created_at, t.lang)}{o.paid_at ? ` · ${t("payée", "paid")} ${fmtDateTime(o.paid_at, t.lang)}` : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-lg font-semibold tabular-nums">{formatMoney(o.amount, o.currency, t.lang)}</span>
                  <StatusBadge map={ORDER_STATUS} value={o.status} />
                </div>
              </div>
              {o.invitation_deleted_at && o.status === "paid" && (
                <p className="border-destructive/40 bg-destructive/5 mt-3 rounded-lg border px-3 py-2 text-sm">
                  {t("Le client a supprimé son invitation le", "The customer deleted their invitation on")} {fmtDateTime(o.invitation_deleted_at, t.lang)}.{" "}
                  {o.payment_method === "test" ? t("Paiement de test : rien à rembourser.", "Test payment: nothing to refund.") : t("Examinez s'il faut le rembourser (voir la politique de remboursement).", "Check whether a refund is due (see the refund policy).")}
                </p>
              )}
              {(o.status === "pending" || o.status === "failed" || o.status === "paid") && (
                <form action={updateOrder} className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                  <input type="hidden" name="orderId" value={o.id} />
                  {o.status !== "paid" && o.flexpay_order_number && (
                    <Button type="submit" name="action" value="check" variant="outline" size="sm"><RefreshCw className="size-4" />{t("Vérifier avec FlexPay", "Check with FlexPay")}</Button>
                  )}
                  {o.status === "paid" && o.payment_method !== "test" && (
                    <ConfirmButton message={t("Marquer cette commande comme remboursée ? L'invitation sera suspendue. Le remboursement lui-même se fait chez FlexPay.", "Mark this order as refunded? The invitation will be suspended. The refund itself is made through FlexPay.")} name="action" value="refund" variant={o.invitation_deleted_at ? "default" : "outline"} size="sm"><Undo2 className="size-4" />{t("Marquer remboursée", "Mark as refunded")}</ConfirmButton>
                  )}
                  {o.status === "paid" && <span className="text-muted-foreground inline-flex items-center gap-1 text-xs"><Check className="size-3.5" />{t("Confirmée par FlexPay", "Confirmed by FlexPay")}</span>}
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager base="/admin/commandes" params={{ q: sp.q, status }} page={page} total={count[0]?.n ?? 0} />
    </>
  );
}
