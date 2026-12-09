import Link from "next/link";

import { fmtDateTime } from "@/lib/admin";
import { getCategory } from "@/lib/catalog";
import { q } from "@/lib/db";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { formatMoney, formatUsdCents } from "@/lib/money";
import { allBalances } from "@/lib/payouts";
import { isTestPayments } from "@/lib/testmode";
import { Bars, HBar, orderStatus, Panel, PageTitle, Stat, StatusBadge } from "./ui";

export default async function AdminHome() {
  const t = await getT();
  const lang = t.lang;
  const [k, daily, byCat, byTier, recent, alerts] = await Promise.all([
    q<Record<string, number>>`
      SELECT
        (SELECT COALESCE(sum(amount_usd_cents),0)::int FROM orders WHERE status='paid') AS revenue,
        (SELECT COALESCE(sum(amount_usd_cents),0)::int FROM orders WHERE status='paid' AND paid_at > now() - interval '30 days') AS revenue30,
        (SELECT COALESCE(sum(amount_usd_cents),0)::int FROM orders WHERE status='paid' AND paid_at > now() - interval '60 days' AND paid_at <= now() - interval '30 days') AS revenue_prev,
        (SELECT count(*)::int FROM orders WHERE status='paid') AS paid,
        (SELECT count(*)::int FROM orders WHERE status='pending' AND created_at < now() - interval '1 hour') AS stuck,
        (SELECT count(*)::int FROM orders WHERE created_at > now() - interval '30 days') AS orders30,
        (SELECT count(*)::int FROM orders WHERE status='paid' AND created_at > now() - interval '30 days') AS paid30,
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM users WHERE created_at > now() - interval '7 days') AS users7,
        (SELECT count(*)::int FROM invitations WHERE status='published') AS live,
        (SELECT count(*)::int FROM invitations WHERE status='published' AND expires_at < now() + interval '3 days') AS expiring,
        (SELECT count(*)::int FROM rsvps) AS rsvps,
        (SELECT count(*)::int FROM guests) AS guests,
        (SELECT count(DISTINCT invitation_id)::int FROM abuse_reports WHERE status='open') AS reports,
        (SELECT count(*)::int FROM orders WHERE status='paid' AND invitation_deleted_at IS NOT NULL AND payment_method <> 'test') AS to_refund`,
    q<{ d: string; v: number }>`
      SELECT to_char(g.d, 'DD/MM') AS d, COALESCE(sum(o.amount_usd_cents),0)::int AS v
      FROM generate_series((now() AT TIME ZONE 'Africa/Kinshasa')::date - 29, (now() AT TIME ZONE 'Africa/Kinshasa')::date, interval '1 day') AS g(d)
      LEFT JOIN orders o ON o.status='paid' AND (o.paid_at AT TIME ZONE 'Africa/Kinshasa')::date = g.d::date
      GROUP BY g.d ORDER BY g.d`,
    q<{ category: string; n: number; v: number }>`
      SELECT category, count(*)::int AS n, sum(amount_usd_cents)::int AS v FROM orders WHERE status='paid' GROUP BY category ORDER BY v DESC`,
    q<{ tier: string; n: number }>`SELECT tier, count(*)::int AS n FROM orders WHERE status='paid' GROUP BY tier ORDER BY n DESC`,
    q<{ id: string; reference: string; status: string; amount: number; currency: "USD" | "CDF"; created_at: string; email: string; category: string }>`
      SELECT o.id, o.reference, o.status, o.amount, o.currency, o.created_at, u.email, o.category
      FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC LIMIT 6`,
    q<{ id: number; action: string; entity_id: string | null; created_at: string }>`
      SELECT id, action, entity_id, created_at FROM audit_log
      WHERE action LIKE 'order.%mismatch' OR action IN ('callback.unknown_order','order.provider_error') OR action LIKE 'error.%'
      ORDER BY id DESC LIMIT 5`,
  ]);
  const tk = (await q<{ sold: number; gross: number; commission: number; live: number }>`
    SELECT (SELECT count(*)::int FROM tickets WHERE status <> 'void') AS sold,
           COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE status = 'paid'), 0)::int AS gross,
           COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders WHERE status = 'paid'), 0)::int AS commission,
           (SELECT count(*)::int FROM events WHERE status = 'published') AS live`)[0]!;
  const toPay = (await allBalances().catch(() => [])).reduce((s, b) => s + b.due, 0);
  const rf = (await q<{ c: number; s: number }>`SELECT count(*)::int AS c, COALESCE(sum(total_usd_cents), 0)::int AS s FROM ticket_orders WHERE status = 'refunded' AND refund_done_at IS NULL`.catch(() => []))[0] ?? { c: 0, s: 0 };
  const catLabel = (id: string) => { const c = getCategory(id); return c ? td(lang, c.label) : id; };
  const s = k[0]!;
  const growth = s.revenue_prev ? Math.round(((s.revenue30! - s.revenue_prev) / s.revenue_prev) * 100) : null;
  const conv = s.orders30 ? Math.round((s.paid30! / s.orders30) * 100) : null;
  const needs = (s.reports ?? 0) + (s.stuck ?? 0) + (s.to_refund ?? 0) + alerts.length;

  return (
    <>
      <PageTitle title={t("Vue d'ensemble", "Overview")} hint={t("L'état du service en un coup d'œil.", "The state of the service at a glance.")}>
        {isTestPayments() && <span className="bg-accent rounded-full border px-3 py-1 text-xs">{t("Paiements en mode test", "Payments in test mode")}</span>}
      </PageTitle>

      {needs > 0 && (
        <div className="border-destructive/40 bg-destructive/5 mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border px-4 py-3 text-sm">
          <strong>{t("À traiter", "To do")}</strong>
          {s.reports! > 0 && <Link href="/admin/moderation" className="underline-offset-4 hover:underline">{t(`${s.reports} invitation(s) signalée(s)`, `${s.reports} reported invitation(s)`)}</Link>}
          {s.stuck! > 0 && <Link href="/admin/commandes?status=pending" className="underline-offset-4 hover:underline">{t(`${s.stuck} commande(s) en attente depuis plus d'une heure`, `${s.stuck} order(s) pending for over an hour`)}</Link>}
          {s.to_refund! > 0 && <Link href="/admin/commandes?status=paid" className="underline-offset-4 hover:underline">{t(`${s.to_refund} invitation(s) supprimée(s) par le client : remboursement à examiner`, `${s.to_refund} invitation(s) deleted by the customer: refund to review`)}</Link>}
          {alerts.length > 0 && <Link href="/admin/journal" className="underline-offset-4 hover:underline">{t(`${alerts.length} alerte(s) dans le journal`, `${alerts.length} alert(s) in the log`)}</Link>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Chiffre d'affaires (30 j)", "Revenue (30 d)")} value={formatUsdCents(s.revenue30!)} sub={growth === null ? t("Pas encore de comparaison", "No comparison yet") : t(`${growth >= 0 ? "+" : ""}${growth} % vs 30 j précédents`, `${growth >= 0 ? "+" : ""}${growth}% vs previous 30 d`)} tone={growth !== null && growth >= 0 ? "good" : undefined} />
        <Stat label={t("Chiffre d'affaires total", "Total revenue")} value={formatUsdCents(s.revenue!)} sub={t(`${s.paid} commande(s) payée(s)`, `${s.paid} paid order(s)`)} />
        <Stat label={t("Conversion (30 j)", "Conversion (30 d)")} value={conv === null ? "—" : t(`${conv} %`, `${conv}%`)} sub={t(`${s.paid30} payée(s) sur ${s.orders30}`, `${s.paid30} paid out of ${s.orders30}`)} />
        <Stat label={t("Utilisateurs", "Users")} value={s.users} sub={t(`+${s.users7} cette semaine`, `+${s.users7} this week`)} />
        <Stat label={t("Invitations en ligne", "Live invitations")} value={s.live} sub={s.expiring ? t(`${s.expiring} expirent sous 3 jours`, `${s.expiring} expiring within 3 days`) : t("Aucune expiration proche", "No upcoming expirations")} />
        <Stat label={t("Invités enregistrés", "Registered guests")} value={s.guests} />
        <Stat label={t("Réponses reçues", "Replies received")} value={s.rsvps} />
        <Stat label={t("Signalements ouverts", "Open reports")} value={s.reports} tone={s.reports! > 0 ? "warn" : undefined} />
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t("Billetterie", "Ticketing")}</h2>
          <Link href="/admin/evenements" className="text-primary text-xs underline-offset-4 hover:underline">{t("Gérer les événements", "Manage events")}</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label={t("Événements en vente", "Events on sale")} value={tk.live} />
          <Stat label={t("Billets vendus", "Tickets sold")} value={tk.sold} />
          <Stat label={t("Ventes de billets", "Ticket sales")} value={formatUsdCents(tk.gross)} />
          <Stat label={t("Commission billets", "Ticket commission")} value={formatUsdCents(tk.commission)} tone="good" />
          <Stat label={t("À verser aux organisateurs", "Owed to organizers")} value={formatUsdCents(toPay)} tone={toPay > 0 ? "warn" : undefined} />
          <Stat label={t("Remboursements à rendre", "Refunds to pay back")} value={formatUsdCents(rf.s)} sub={t(`${rf.c} commande(s)`, `${rf.c} order(s)`)} tone={rf.c > 0 ? "warn" : undefined} />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Panel title={t("Ventes des 30 derniers jours", "Sales over the last 30 days")} hint={t("En dollars, par jour (heure de Kinshasa).", "In dollars, per day (Kinshasa time).")}>
            <Bars data={daily.map((d) => ({ label: d.d, value: d.v }))} format={formatUsdCents} label={t("Ventes par jour", "Sales per day")} />
          </Panel>
        </div>
        <Panel title={t("Par formule", "By plan")} hint={t("Commandes payées.", "Paid orders.")}>
          <HBar rows={byTier.map((tr) => ({ label: td(lang, tr.tier.charAt(0).toUpperCase() + tr.tier.slice(1)), value: tr.n }))} format={(n) => `${n}`} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title={t("Ventes par catégorie", "Sales by category")} hint={t("Chiffre d'affaires, commandes payées.", "Revenue, paid orders.")}>
          <HBar rows={byCat.map((c) => ({ label: `${catLabel(c.category)} (${c.n})`, value: c.v }))} format={formatUsdCents} />
        </Panel>
        <Panel title={t("Dernières commandes", "Latest orders")} action={<Link href="/admin/commandes" className="text-primary text-xs underline-offset-4 hover:underline">{t("Tout voir", "View all")}</Link>}>
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("Aucune commande.", "No orders.")}</p>
          ) : (
            <ul className="divide-y text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate">{o.email}</p>
                    <p className="text-muted-foreground text-xs">{catLabel(o.category)} · {fmtDateTime(o.created_at, lang)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums">{formatMoney(o.amount, o.currency, lang)}</span>
                    <StatusBadge map={orderStatus(t)} value={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
