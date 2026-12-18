import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { q } from "@/lib/db";
import { EVENT_KIND_LABELS, fmtEventDay } from "@/lib/event-format";
import { formatUsdCents } from "@/lib/money";

export const metadata: Metadata = { title: "Événements et billets", description: "Concerts, soirées, conférences : achetez vos billets en ligne avec QR d'entrée." };
export const dynamic = "force-dynamic";

export default async function EventsPage() {
  if (!(await cookies()).get("aliko_app")) redirect("/");
  const rows = await q<{ slug: string; title: string; kind: string; venue: string; city: string; startsAt: string; from: number; cover: string | null }>`
    SELECT e.slug, e.cover_url AS cover, e.title, e.kind, e.venue, e.city, e.starts_at::text AS "startsAt",
      COALESCE((SELECT min(price_usd_cents) FROM ticket_types t WHERE t.event_id = e.id), 0)::int AS "from"
    FROM events e WHERE e.status = 'published' AND e.starts_at > now() - interval '1 day' ORDER BY e.starts_at LIMIT 100`;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-3xl font-semibold">Événements</h1>
        <p className="text-muted-foreground mt-1">Achetez vos billets en ligne : un QR code vous ouvre l&apos;entrée.</p>
        {rows.length === 0 ? (
          <p className="text-muted-foreground mt-10">Aucun événement à venir pour le moment.</p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((e) => (
              <Link key={e.slug} href={`/evenements/${e.slug}`} className="group bg-card overflow-hidden rounded-xl border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.cover ?? `/api/m/poster/${e.slug}`} alt={e.title} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                <div className="p-4">
                  <div className="text-primary text-xs">{EVENT_KIND_LABELS[e.kind] ?? e.kind}</div>
                  <div className="font-semibold">{e.title}</div>
                  <div className="text-muted-foreground mt-1 text-sm">{fmtEventDay(e.startsAt)}{e.city ? ` · ${e.city}` : ""}</div>
                  <div className="mt-2 text-sm font-medium">{e.from === 0 ? "Gratuit" : `dès ${formatUsdCents(e.from)}`}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
