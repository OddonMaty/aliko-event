import { Banknote } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/admin";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { allBalances, OPERATORS, payoutDelayDays } from "@/lib/payouts";
import { recordPayout } from "../actions";
import { PageTitle, Panel, Stat } from "../ui";

export default async function PayoutsAdmin() {
  const t = await getT();
  const [balances, delay, infos, history] = await Promise.all([
    allBalances(),
    payoutDelayDays(),
    q<{ user_id: string; operator: string; phone: string; holder_name: string }>`SELECT user_id::text AS user_id, operator, phone, holder_name FROM organizer_payout_info`,
    q<{ id: string; amount: number; operator: string | null; destination: string | null; reference: string | null; created_at: string; name: string }>`
      SELECT p.id::text AS id, p.amount_usd_cents AS amount, p.operator, p.destination, p.reference, p.created_at, u.name
      FROM payouts p JOIN users u ON u.id = p.organizer_id ORDER BY p.created_at DESC LIMIT 30`,
  ]);
  const info = new Map(infos.map((i) => [i.user_id, i]));
  const due = balances.reduce((s, b) => s + b.due, 0);
  const pending = balances.reduce((s, b) => s + b.pending, 0);
  const paid = balances.reduce((s, b) => s + b.paid, 0);
  const rows = [...balances].sort((a, b) => b.due - a.due);

  return (
    <>
      <PageTitle title={t("Versements aux organisateurs", "Organizer payouts")} hint={t(`L'argent des billets, commission déduite, est reversé ${delay} jour(s) après la date de l'événement. Le virement se fait chez l'opérateur ; ici vous le consignez.`, `Ticket money, minus commission, is paid out ${delay} day(s) after the event date. The transfer is made at the operator; here you record it.`)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label={t("À verser maintenant", "To pay now")} value={formatUsdCents(due)} tone={due > 0 ? "warn" : undefined} />
        <Stat label={t("En attente (événements à venir)", "Pending (upcoming events)")} value={formatUsdCents(pending)} />
        <Stat label={t("Déjà versé", "Already paid")} value={formatUsdCents(paid)} />
      </div>

      <div className="mt-6 space-y-2">
        {rows.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucune vente de billets pour le moment.", "No ticket sales yet.")}</p>
        ) : rows.map((b) => {
          const i = info.get(b.id);
          return (
            <div key={b.id} className="bg-card rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{b.name} <span className="text-muted-foreground font-normal">· {b.email}</span></p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {i ? `${OPERATORS[i.operator]} · ${i.phone} · ${i.holder_name}` : t("Coordonnées de paiement non renseignées", "No payout details yet")}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">{t("Net", "Net")} {formatUsdCents(b.net)} · {t("en attente", "pending")} {formatUsdCents(b.pending)} · {t("déjà versé", "paid")} {formatUsdCents(b.paid)}</p>
                </div>
                <span className="text-lg font-semibold tabular-nums">{formatUsdCents(b.due)}</span>
              </div>
              {b.due > 0 && (
                <form action={recordPayout} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
                  <input type="hidden" name="organizerId" value={b.id} />
                  <div className="space-y-1"><label className="text-xs" htmlFor={`a-${b.id}`}>{t("Montant versé ($)", "Amount paid ($)")}</label><Input id={`a-${b.id}`} name="amount" type="number" step="0.01" min="0.01" max={(b.due / 100).toFixed(2)} defaultValue={(b.due / 100).toFixed(2)} className="w-32" required /></div>
                  <div className="space-y-1"><label className="text-xs" htmlFor={`r-${b.id}`}>{t("Référence du transfert", "Transfer reference")}</label><Input id={`r-${b.id}`} name="reference" maxLength={80} className="w-44" /></div>
                  <Button type="submit" size="sm"><Banknote className="size-4" />{t("Marquer comme versé", "Mark as paid")}</Button>
                </form>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6">
        <Panel title={t("Derniers versements", "Latest payouts")}>
          {history.length === 0 ? <p className="text-muted-foreground text-sm">{t("Aucun versement.", "No payouts.")}</p> : (
            <ul className="divide-y text-sm">
              {history.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0"><p className="truncate">{p.name}</p><p className="text-muted-foreground truncate text-xs">{fmtDateTime(p.created_at, t.lang)} · {OPERATORS[p.operator ?? ""] ?? ""} {p.destination ?? ""}{p.reference ? ` · ${p.reference}` : ""}</p></div>
                  <strong className="shrink-0 tabular-nums">{formatUsdCents(p.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
