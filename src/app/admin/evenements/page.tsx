import Link from "next/link";
import { Ban, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fmtDate, fmtDateTime } from "@/lib/admin";
import { commissionLabel } from "@/lib/commission";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { adminCancelEvent, moderateEvent } from "../actions";
import { ConfirmButton } from "../confirm-button";
import { PageTitle, Panel, Stat } from "../ui";

export default async function AdminEvents() {
  const t = await getT();
  const cfg = (await getSettings()).ticketing;
  const [tot, rows, recent] = await Promise.all([
    q<{ events: number; live: number; sold: number; used: number; gross: number; commission: number }>`
      SELECT (SELECT count(*)::int FROM events) AS events,
             (SELECT count(*)::int FROM events WHERE status = 'published') AS live,
             (SELECT count(*)::int FROM tickets WHERE status <> 'void') AS sold,
             (SELECT count(*)::int FROM tickets WHERE status = 'used') AS used,
             COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE status = 'paid'), 0)::int AS gross,
             COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders WHERE status = 'paid'), 0)::int AS commission`,
    q<{ id: string; slug: string; title: string; status: string; starts_at: string; cover_url: string | null; cancelled_at: string | null; organizer: string; email: string; capacity: number; sold: number; used: number; gross: number; commission: number }>`
      SELECT e.id::text AS id, e.slug, e.title, e.status, e.starts_at::text AS starts_at, e.cover_url, e.cancelled_at::text AS cancelled_at, u.name AS organizer, u.email,
        COALESCE((SELECT sum(quantity) FROM ticket_types WHERE event_id = e.id), 0)::int AS capacity,
        (SELECT count(*)::int FROM tickets k WHERE k.event_id = e.id AND k.status <> 'void') AS sold,
        (SELECT count(*)::int FROM tickets k WHERE k.event_id = e.id AND k.status = 'used') AS used,
        COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS gross,
        COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS commission
      FROM events e JOIN users u ON u.id = e.organizer_id ORDER BY e.created_at DESC LIMIT 100`,
    q<{ id: string; reference: string; total: number; commission: number; status: string; created_at: string; title: string; email: string }>`
      SELECT o.id::text AS id, o.reference, o.total_usd_cents AS total, o.commission_usd_cents AS commission, o.status, o.created_at, e.title, u.email
      FROM ticket_orders o JOIN events e ON e.id = o.event_id JOIN users u ON u.id = o.buyer_id ORDER BY o.created_at DESC LIMIT 10`,
  ]);
  const s = tot[0]!;
  const label: Record<string, string> = { draft: t("Brouillon", "Draft"), published: t("En vente", "On sale"), cancelled: t("Suspendu", "Suspended") };

  return (
    <>
      <PageTitle title={t("Événements et billets", "Events and tickets")} hint={t("Les événements créés par les organisateurs, leurs ventes et votre commission.", "Events created by organizers, their sales and your commission.")}>
        <Link href="/admin/reglages" className="text-primary text-xs underline-offset-4 hover:underline">{t("Commission actuelle :", "Current commission:")} {commissionLabel(cfg)}</Link>
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Événements", "Events")} value={s.events} sub={t(`${s.live} en vente`, `${s.live} on sale`)} />
        <Stat label={t("Billets vendus", "Tickets sold")} value={s.sold} sub={t(`${s.used} entrée(s) validée(s)`, `${s.used} entry(ies) validated`)} />
        <Stat label={t("Ventes de billets", "Ticket sales")} value={formatUsdCents(s.gross)} sub={t("Montant payé par les acheteurs", "Amount paid by buyers")} />
        <Stat label={t("Votre commission", "Your commission")} value={formatUsdCents(s.commission)} sub={t(`À reverser aux organisateurs : ${formatUsdCents(s.gross - s.commission)}`, `Owed to organizers: ${formatUsdCents(s.gross - s.commission)}`)} tone="good" />
      </div>

      <div className="mt-6 space-y-2">
        {rows.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucun événement pour le moment.", "No events yet.")}</p>
        ) : rows.map((e) => (
          <div key={e.id} className="bg-card rounded-xl border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{e.title} <span className="text-muted-foreground font-normal">· {e.cancelled_at ? t("Annulé", "Cancelled") : (label[e.status] ?? e.status)}</span></p>
                <p className="text-muted-foreground mt-0.5 text-xs">{e.organizer} · {e.email} · {fmtDate(e.starts_at, t.lang)}{e.cover_url ? "" : ` · ${t("sans affiche", "no poster")}`}</p>
                <p className="text-muted-foreground mt-0.5 text-xs">{e.sold}/{e.capacity} {t("billets", "tickets")} · {e.used} {t("entrée(s)", "entry(ies)")} · {t("ventes", "sales")} {formatUsdCents(e.gross)} · {t("commission", "commission")} {formatUsdCents(e.commission)}</p>
              </div>
              <form action={moderateEvent} className="flex flex-wrap gap-2">
                <input type="hidden" name="eventId" value={e.id} />
                <Button asChild variant="outline" size="sm"><Link href={`/evenements/${e.slug}`}>{t("Voir", "View")}</Link></Button>
                {e.status === "published" ? (
                  <ConfirmButton message={t("Suspendre cet événement ? Il disparaît du site et de l'app ; les billets déjà vendus restent valables.", "Suspend this event? It disappears from the site and the app; tickets already sold stay valid.")} name="action" value="suspend" variant="outline" size="sm"><Ban className="size-4" />{t("Suspendre", "Suspend")}</ConfirmButton>
                ) : e.status === "cancelled" && e.cover_url && !e.cancelled_at ? (
                  <Button type="submit" name="action" value="restore" variant="outline" size="sm"><RotateCcw className="size-4" />{t("Remettre en vente", "Put back on sale")}</Button>
                ) : null}
              </form>
              {!e.cancelled_at && new Date(e.starts_at).getTime() > Date.now() && (
                <form action={adminCancelEvent}>
                  <input type="hidden" name="eventId" value={e.id} />
                  <input type="hidden" name="reason" value="Annulé par Aliko Event" />
                  <ConfirmButton message={t("Annuler cet événement et rembourser tous les acheteurs ? Action définitive.", "Cancel this event and refund all buyers? This cannot be undone.")} variant="destructive" size="sm">{t("Annuler et rembourser", "Cancel and refund")}</ConfirmButton>
                </form>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <Panel title={t("Dernières ventes de billets", "Latest ticket sales")}>
          {recent.length === 0 ? <p className="text-muted-foreground text-sm">{t("Aucune vente.", "No sales.")}</p> : (
            <ul className="divide-y text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0"><p className="truncate">{o.title}</p><p className="text-muted-foreground truncate text-xs">{o.email} · {fmtDateTime(o.created_at, t.lang)} · {o.status}</p></div>
                  <div className="shrink-0 text-right tabular-nums"><p>{formatUsdCents(o.total)}</p><p className="text-muted-foreground text-xs">{t("commission", "commission")} {formatUsdCents(o.commission)}</p></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
