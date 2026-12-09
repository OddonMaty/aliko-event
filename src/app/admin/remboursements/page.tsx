import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/admin";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { markRefundDone } from "../actions";
import { PageTitle, Panel, Stat } from "../ui";

interface Row { id: string; reference: string; total: number; method: string; reason: string | null; refunded_at: string; done_at: string | null; note: string | null; title: string; name: string; email: string }

export default async function RefundsAdmin() {
  const t = await getT();
  const rows = await q<Row>`
    SELECT o.id::text AS id, o.reference, o.total_usd_cents AS total, o.payment_method AS method, o.refund_reason AS reason,
           o.refunded_at::text AS refunded_at, o.refund_done_at::text AS done_at, o.refund_note AS note, e.title, u.name, u.email
    FROM ticket_orders o JOIN events e ON e.id = o.event_id JOIN users u ON u.id = o.buyer_id
    WHERE o.status = 'refunded' ORDER BY o.refunded_at DESC LIMIT 200`;
  const todo = rows.filter((r) => !r.done_at);
  const done = rows.filter((r) => r.done_at);
  const why = (r: string | null) => (r === "event_cancelled" ? t("Événement annulé", "Event cancelled") : r === "buyer_request" ? t("Demande de l'acheteur", "Buyer request") : "");

  return (
    <>
      <PageTitle title={t("Remboursements de billets", "Ticket refunds")} hint={t("Les billets sont annulés automatiquement ; ici vous rendez l'argent à l'acheteur (FlexPay ou opérateur) puis vous le consignez. En mode test, aucun argent réel n'a bougé.", "Tickets are cancelled automatically; here you give the money back to the buyer (FlexPay or operator) and record it. In test mode no real money moved.")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label={t("À rembourser", "To refund")} value={formatUsdCents(todo.reduce((s, r) => s + r.total, 0))} sub={t(`${todo.length} commande(s)`, `${todo.length} order(s)`)} tone={todo.length ? "warn" : undefined} />
        <Stat label={t("Déjà rendu", "Already refunded")} value={formatUsdCents(done.reduce((s, r) => s + r.total, 0))} sub={t(`${done.length} commande(s)`, `${done.length} order(s)`)} />
      </div>

      <div className="mt-6 space-y-2">
        {todo.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucun remboursement en attente.", "No refund pending.")}</p>
        ) : todo.map((r) => (
          <div key={r.id} className="bg-card rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{r.name} <span className="text-muted-foreground font-normal">· {r.email}</span></p>
                <p className="text-muted-foreground mt-0.5 text-xs">{r.title} · {why(r.reason)} · {fmtDateTime(r.refunded_at, t.lang)} · {t("réf.", "ref.")} {r.reference} · {r.method === "test" ? t("paiement test", "test payment") : r.method}</p>
              </div>
              <span className="text-lg font-semibold tabular-nums">{formatUsdCents(r.total)}</span>
            </div>
            <form action={markRefundDone} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
              <input type="hidden" name="orderId" value={r.id} />
              <div className="space-y-1"><label className="text-xs" htmlFor={`n-${r.id}`}>{t("Référence du remboursement", "Refund reference")}</label><Input id={`n-${r.id}`} name="note" maxLength={200} className="w-56" /></div>
              <Button type="submit" size="sm"><Check className="size-4" />{t("Marquer comme remboursé", "Mark as refunded")}</Button>
            </form>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <Panel title={t("Remboursements rendus", "Refunds paid back")}>
          {done.length === 0 ? <p className="text-muted-foreground text-sm">{t("Aucun.", "None.")}</p> : (
            <ul className="divide-y text-sm">
              {done.slice(0, 30).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0"><p className="truncate">{r.name} · {r.title}</p><p className="text-muted-foreground truncate text-xs">{fmtDateTime(r.done_at, t.lang)}{r.note ? ` · ${r.note}` : ""}</p></div>
                  <strong className="shrink-0 tabular-nums">{formatUsdCents(r.total)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
