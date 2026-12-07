import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TicketPicker } from "@/components/ticket-picker";
import { getCurrentUser } from "@/lib/auth";
import { EVENT_KIND_LABELS, fmtEventDate } from "@/lib/event-format";
import { findEvent, ticketTypes } from "@/lib/ticketing";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const ev = await findEvent((await params).slug);
  return ev && ev.status === "published" ? { title: ev.title, description: ev.description.slice(0, 150) } : { title: "Événement", robots: { index: false } };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ev = await findEvent(slug);
  if (!ev) notFound();
  const user = await getCurrentUser();
  const mine = !!user && (user.id === ev.organizer_id || user.role === "admin");
  if (ev.status !== "published" && !mine) notFound();
  const types = await ticketTypes(ev.id);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1fr_1.1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ev.cover_url ?? `/api/m/poster/${ev.slug}`} alt={ev.title} className="w-full rounded-xl border object-cover" />
        <div>
          {ev.status !== "published" && <p className="text-primary mb-2 text-sm">Aperçu — événement non publié</p>}
          <div className="text-primary text-sm">{EVENT_KIND_LABELS[ev.kind] ?? ev.kind}</div>
          <h1 className="mt-1 text-3xl font-semibold">{ev.title}</h1>
          <div className="text-muted-foreground mt-3 space-y-1 text-sm">
            <div className="flex items-center gap-2"><CalendarDays className="size-4" /> {fmtEventDate(ev.starts_at)}</div>
            {(ev.venue || ev.city) && <div className="flex items-center gap-2"><MapPin className="size-4" /> {[ev.venue, ev.city].filter(Boolean).join(", ")}</div>}
          </div>
          {ev.description && <p className="mt-5 text-sm whitespace-pre-line">{ev.description}</p>}
          <h2 className="mt-8 mb-3 text-lg font-semibold">Billets</h2>
          {ev.status === "published" ? (
            <TicketPicker eventId={ev.id} slug={ev.slug} nominative={ev.nominative} loggedIn={!!user}
              types={types.map((t) => ({ id: t.id, name: t.name, priceUsdCents: t.price_usd_cents, left: t.left }))} />
          ) : (
            <p className="text-muted-foreground text-sm">La vente s&apos;ouvre dès la publication de l&apos;événement.</p>
          )}
          <p className="text-muted-foreground mt-4 text-xs">{ev.nominative ? "Billets nominatifs : le nom de chaque personne est inscrit sur son billet. " : "Billets au porteur : toute personne présentant le QR code peut entrer. "}Chaque QR code n&apos;est valable qu&apos;une seule fois.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
