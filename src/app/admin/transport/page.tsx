import { Check, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/admin";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { isTestPayments } from "@/lib/testmode";
import { companyBalances } from "@/lib/transport-payouts";
import { PageTitle, Panel, Stat } from "../ui";
import { addCompanyManager, markTransportRefundDone, recordTransportPayout, removeCompanyMember } from "./actions";

export const dynamic = "force-dynamic";

interface Company { id: string; name: string; mode: string; is_demo: boolean; gross: number; commission: number; refunded: number; tickets: number }
interface Member { company_id: string; user_id: string; role: string; name: string; email: string }
interface Refund { id: string; reference: string; total: number; reason: string | null; refunded_at: string; name: string; email: string; route: string; method: string }

export default async function TransportAdmin() {
  const t = await getT();
  const demo = isTestPayments();
  const balances = await companyBalances();
  const [companies, members, refunds] = await Promise.all([
    q<Company>`
      SELECT c.id::text AS id, c.name, c.mode, c.is_demo,
        COALESCE((SELECT sum(o.total_usd_cents) FROM transport_orders o JOIN transport_trips x ON x.id = o.trip_id WHERE x.company_id = c.id AND o.status = 'paid'), 0)::int AS gross,
        COALESCE((SELECT sum(o.commission_usd_cents) FROM transport_orders o JOIN transport_trips x ON x.id = o.trip_id WHERE x.company_id = c.id AND o.status = 'paid'), 0)::int AS commission,
        COALESCE((SELECT sum(o.total_usd_cents) FROM transport_orders o JOIN transport_trips x ON x.id = o.trip_id WHERE x.company_id = c.id AND o.status = 'refunded'), 0)::int AS refunded,
        (SELECT count(*)::int FROM transport_tickets k JOIN transport_trips x ON x.id = k.trip_id WHERE x.company_id = c.id AND k.status <> 'void') AS tickets
      FROM transport_companies c WHERE c.active AND (c.is_demo = false OR ${demo}::boolean) ORDER BY c.name`,
    q<Member>`
      SELECT r.scope_id::text AS company_id, u.id::text AS user_id, r.role, u.name, u.email
      FROM user_roles r JOIN users u ON u.id = r.user_id WHERE r.role IN ('transport_company','boarding_agent') AND r.scope_id IS NOT NULL ORDER BY r.role, u.name`,
    q<Refund>`
      SELECT o.id::text AS id, o.reference, o.total_usd_cents AS total, o.refund_reason AS reason, o.refunded_at::text AS refunded_at, u.name, u.email,
             (t.from_city || ' → ' || t.to_city) AS route, o.payment_method AS method
      FROM transport_orders o JOIN users u ON u.id = o.buyer_id JOIN transport_trips t ON t.id = o.trip_id
      WHERE o.status = 'refunded' AND o.refund_done_at IS NULL AND o.total_usd_cents > 0 ORDER BY o.refunded_at DESC LIMIT 100`,
  ]);
  const why = (r: string | null) => (r === "trip_cancelled" ? t("Départ annulé", "Trip cancelled") : r === "buyer_request" ? t("Demande de l'acheteur", "Buyer request") : "");

  return (
    <>
      <PageTitle title={t("Transport", "Transport")} hint={t("Compagnies, gestionnaires, agents d'embarquement, ventes et remboursements de voyages. Un gestionnaire crée ses départs dans l'app (Créer > Mes départs) et ajoute lui-même ses agents.", "Companies, managers, boarding agents, sales and travel refunds. A manager creates trips in the app (Create > My trips) and adds boarding agents.")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label={t("Ventes de voyages", "Travel sales")} value={formatUsdCents(companies.reduce((s, c) => s + c.gross, 0))} sub={t(`${companies.reduce((s, c) => s + c.tickets, 0)} billet(s)`, `${companies.reduce((s, c) => s + c.tickets, 0)} ticket(s)`)} />
        <Stat label={t("Commission Aliko", "Aliko commission")} value={formatUsdCents(companies.reduce((s, c) => s + c.commission, 0))} />
        <Stat label={t("À rembourser", "To refund")} value={formatUsdCents(refunds.reduce((s, r) => s + r.total, 0))} sub={t(`${refunds.length} commande(s)`, `${refunds.length} order(s)`)} tone={refunds.length ? "warn" : undefined} />
      </div>

      <div className="mt-6 space-y-3">
        {companies.map((c) => {
          const mine = members.filter((m) => m.company_id === c.id);
          const bal = balances.find((b) => b.id === c.id);
          return (
            <Panel key={c.id} title={`${c.name}${c.is_demo ? ` (${t("démo", "demo")})` : ""}`} hint={`${c.mode === "boat" ? t("Bateau", "Boat") : c.mode === "bus" ? "Bus" : t("Bateau et bus", "Boat and bus")} · ${t("ventes", "sales")} ${formatUsdCents(c.gross)} · ${t("commission", "commission")} ${formatUsdCents(c.commission)} · ${t("remboursé", "refunded")} ${formatUsdCents(c.refunded)}`}>
              <ul className="divide-y text-sm">
                {mine.length === 0 && <li className="text-muted-foreground py-2">{t("Aucun gestionnaire ni agent.", "No manager or agent.")}</li>}
                {mine.map((m) => (
                  <li key={m.user_id + m.role} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.name} <span className="text-muted-foreground font-normal">· {m.role === "transport_company" ? t("Gestionnaire", "Manager") : t("Agent d'embarquement", "Boarding agent")}</span></p>
                      <p className="text-muted-foreground truncate text-xs">{m.email}</p>
                    </div>
                    <form action={removeCompanyMember}>
                      <input type="hidden" name="companyId" value={c.id} /><input type="hidden" name="userId" value={m.user_id} /><input type="hidden" name="role" value={m.role} />
                      <Button type="submit" variant="outline" size="sm" aria-label={t("Retirer", "Remove")}><X className="size-4" /></Button>
                    </form>
                  </li>
                ))}
              </ul>
              {bal && (
                <div className="mt-3 border-t pt-3">
                  <p className="text-sm font-medium">{t("Versements à la compagnie", "Payouts to the company")}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">{t(`À verser maintenant ${formatUsdCents(bal.due)} · en attente (départs récents ou à venir) ${formatUsdCents(bal.pending)} · déjà versé ${formatUsdCents(bal.paid)}`, `Due now ${formatUsdCents(bal.due)} · pending (recent or upcoming trips) ${formatUsdCents(bal.pending)} · already paid ${formatUsdCents(bal.paid)}`)}</p>
                  {bal.due > 0 && (
                    <form action={recordTransportPayout} className="mt-2 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="companyId" value={c.id} />
                      <div className="space-y-1"><label className="text-xs" htmlFor={`a-${c.id}`}>{t("Montant versé ($)", "Amount paid ($)")}</label><Input id={`a-${c.id}`} name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" defaultValue={(bal.due / 100).toFixed(2)} required className="w-32" /></div>
                      <div className="space-y-1"><label className="text-xs" htmlFor={`r-${c.id}`}>{t("Référence du virement", "Transfer reference")}</label><Input id={`r-${c.id}`} name="reference" maxLength={100} className="w-48" /></div>
                      <Button type="submit" size="sm"><Check className="size-4" />{t("Consigner le versement", "Record payout")}</Button>
                    </form>
                  )}
                </div>
              )}
              <form action={addCompanyManager} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
                <input type="hidden" name="companyId" value={c.id} />
                <div className="space-y-1"><label className="text-xs" htmlFor={`e-${c.id}`}>{t("E-mail du compte à nommer gestionnaire", "Account email to make manager")}</label><Input id={`e-${c.id}`} name="email" type="email" required maxLength={200} className="w-64" /></div>
                <Button type="submit" size="sm"><Plus className="size-4" />{t("Nommer gestionnaire", "Make manager")}</Button>
              </form>
            </Panel>
          );
        })}
      </div>

      <div className="mt-6 space-y-2">
        <h2 className="text-sm font-semibold">{t("Remboursements de voyages à rendre", "Travel refunds to pay back")}</h2>
        {refunds.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">{t("Aucun remboursement en attente.", "No refund pending.")}</p>
        ) : refunds.map((r) => (
          <div key={r.id} className="bg-card rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{r.name} <span className="text-muted-foreground font-normal">· {r.email}</span></p>
                <p className="text-muted-foreground mt-0.5 text-xs">{r.route} · {why(r.reason)} · {fmtDateTime(r.refunded_at, t.lang)} · {t("réf.", "ref.")} {r.reference} · {r.method === "test" ? t("paiement test", "test payment") : r.method}</p>
              </div>
              <span className="text-lg font-semibold tabular-nums">{formatUsdCents(r.total)}</span>
            </div>
            <form action={markTransportRefundDone} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
              <input type="hidden" name="orderId" value={r.id} />
              <div className="space-y-1"><label className="text-xs" htmlFor={`n-${r.id}`}>{t("Référence du remboursement", "Refund reference")}</label><Input id={`n-${r.id}`} name="note" maxLength={200} className="w-56" /></div>
              <Button type="submit" size="sm"><Check className="size-4" />{t("Marquer comme remboursé", "Mark as refunded")}</Button>
            </form>
          </div>
        ))}
      </div>
    </>
  );
}
