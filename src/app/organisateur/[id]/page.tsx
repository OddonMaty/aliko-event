import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CancelEventPanel } from "@/components/cancel-event-panel";
import { CopyButton } from "@/components/copy-button";
import { EventForm, type EventFormValues } from "@/components/event-form";
import { SiteHeader } from "@/components/site-header";
import { TicketScanner } from "@/components/ticket-scanner";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatUsdCents } from "@/lib/money";
import { appUrl } from "@/lib/utils";
import { commissionLabel } from "@/lib/commission";
import { getSettings } from "@/lib/settings";
import { findEvent, ticketTypes, UUID_RE } from "@/lib/ticketing";

export const metadata: Metadata = { title: "Gérer l'événement", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ManageEvent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const { id } = await params;
  const { cree } = await searchParams;
  const user = await requireUser(`/organisateur/${id}`);
  if (!UUID_RE.test(id)) notFound();
  const ev = await findEvent(id);
  if (!ev || (ev.organizer_id !== user.id && user.role !== "admin")) notFound();
  const cx = (await q<{ cancelled_at: string | null; cancel_reason: string | null; refunded: number; refunded_cents: number }>`
    SELECT e.cancelled_at::text AS cancelled_at, e.cancel_reason,
      (SELECT count(*)::int FROM ticket_orders WHERE event_id = e.id AND status = 'refunded') AS refunded,
      COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE event_id = e.id AND status = 'refunded'), 0)::int AS refunded_cents
    FROM events e WHERE e.id = ${ev.id}`)[0];
  const cancelled = !!cx?.cancelled_at;
  const note = commissionLabel((await getSettings()).ticketing);
  const types = await ticketTypes(ev.id);
  const tot = (await q<{ gross: number; commission: number; sold: number; used: number }>`
    SELECT COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE event_id = ${ev.id} AND status = 'paid'), 0)::int AS gross,
           COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders WHERE event_id = ${ev.id} AND status = 'paid'), 0)::int AS commission,
           (SELECT count(*)::int FROM tickets WHERE event_id = ${ev.id} AND status <> 'void') AS sold,
           (SELECT count(*)::int FROM tickets WHERE event_id = ${ev.id} AND status = 'used') AS used`)[0];
  const buyers = await q<{ code: string; holder: string | null; type: string; status: string; buyer: string }>`
    SELECT k.code, k.holder_name AS holder, tt.name AS type, k.status, u.name AS buyer
    FROM tickets k JOIN ticket_types tt ON tt.id = k.ticket_type_id JOIN users u ON u.id = k.buyer_id
    WHERE k.event_id = ${ev.id} AND k.status <> 'void' ORDER BY k.created_at DESC LIMIT 200`;

  const initial: EventFormValues = {
    id: ev.id, title: ev.title, description: ev.description, kind: ev.kind, venue: ev.venue, city: ev.city,
    startsAt: new Date(ev.starts_at).toISOString(), coverUrl: ev.cover_url ?? "", status: ev.status, nominative: ev.nominative, lockNominative: tot.sold > 0,
    types: types.map((t) => ({ id: t.id, name: t.name, price: String(t.price_usd_cents / 100), quantity: String(t.quantity) })),
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-10 px-4 py-10">
        <div>
          <Link href="/organisateur" className="text-muted-foreground text-sm hover:underline">← Mes événements</Link>
          <h1 className="mt-1 text-3xl font-semibold">{ev.title}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {ev.status === "published" ? <>En vente · <Link className="text-primary underline" href={`/evenements/${ev.slug}`}>voir la page publique</Link></> : ev.status === "draft" ? <>Brouillon · <Link className="text-primary underline" href={`/evenements/${ev.slug}`}>aperçu</Link> · publiez pour ouvrir la vente</> : cancelled ? "Annulé" : "Suspendu par Aliko Event"}
          </p>
        </div>

        {cancelled && (
          <section role="status" className="border-destructive/40 rounded-xl border p-5 text-sm">
            <h2 className="text-lg font-semibold">Événement annulé</h2>
            <p className="text-muted-foreground mt-1">{cx.cancel_reason ? `Motif : ${cx.cancel_reason}. ` : ""}{cx.refunded} commande(s) remboursée(s) pour {formatUsdCents(cx.refunded_cents)}. Aucune commission ni versement n'est dû sur ces ventes.</p>
          </section>
        )}

        {ev.status === "published" && (
          <section className="bg-card border-primary/40 space-y-3 rounded-xl border p-5">
            <h2 className="text-lg font-semibold">{cree ? "Votre événement est en vente 🎉" : "Votre événement est en vente"}</h2>
            <ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
              <li><strong className="text-foreground">Partagez le lien</strong> de la page ci-dessous (WhatsApp, réseaux sociaux, affiches).</li>
              <li>Le visiteur choisit son billet, le paie, et reçoit <strong className="text-foreground">son QR code</strong> dans « Mes billets ».</li>
              <li><strong className="text-foreground">Le jour J</strong>, scannez les QR codes avec la section « Contrôle d&apos;entrée » : chaque billet authentique n&apos;est accepté qu&apos;une seule fois.</li>
            </ol>
            <div className="flex flex-wrap items-center gap-2">
              <code className="bg-muted max-w-full truncate rounded px-2 py-1 text-xs">{appUrl()}/evenements/{ev.slug}</code>
              <CopyButton value={`${appUrl()}/evenements/${ev.slug}`} label="Copier le lien" />
            </div>
          </section>
        )}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Billets vendus", String(tot.sold)], ["Entrées validées", String(tot.used)], ["Ventes", formatUsdCents(tot.gross)], ["À recevoir (après commission)", formatUsdCents(tot.gross - tot.commission)]].map(([l, v]) => (
            <div key={l} className="bg-card rounded-xl border p-3"><div className="text-muted-foreground text-xs">{l}</div><div className="text-xl font-semibold">{v}</div></div>
          ))}
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold">Contrôle d&apos;entrée (le jour de l&apos;événement)</h2>
          <TicketScanner eventId={ev.id} />
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold">Informations et billets</h2>
          {cancelled ? <p className="text-muted-foreground text-sm">Cet événement est annulé : les informations ne sont plus modifiables.</p> : <EventForm initial={initial} commissionNote={note} />}
          {!cancelled && ev.status !== "cancelled" && (ev.status === "published" || tot.sold > 0) && new Date(ev.starts_at).getTime() > Date.now() && <CancelEventPanel eventId={ev.id} sold={tot.sold} />}
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold">Billets vendus</h2>
          {buyers.length === 0 ? <p className="text-muted-foreground text-sm">Aucune vente pour le moment.</p> : (
            <ul className="divide-y rounded-xl border text-sm">
              {buyers.map((b) => (
                <li key={b.code} className="flex items-center justify-between gap-2 p-3">
                  <span>{b.holder ?? b.buyer} · {b.type}</span>
                  <span className={b.status === "used" ? "text-muted-foreground" : "text-primary"}>{b.status === "used" ? "Entré" : "Valide"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

