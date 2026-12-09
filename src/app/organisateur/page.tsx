import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { fmtEventDay } from "@/lib/event-format";
import { formatUsdCents } from "@/lib/money";
import { commissionLabel } from "@/lib/commission";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Espace organisateur", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrganizerPage() {
  const user = await requireUser("/organisateur");
  const note = commissionLabel((await getSettings()).ticketing);
  const rows = await q<{ id: string; title: string; status: string; startsAt: string; sold: number; gross: number; commission: number }>`
    SELECT e.id::text AS id, e.title, e.status, e.starts_at::text AS "startsAt",
      (SELECT count(*)::int FROM tickets k WHERE k.event_id = e.id AND k.status <> 'void') AS sold,
      COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS gross,
      COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS commission
    FROM events e WHERE e.organizer_id = ${user.id} ORDER BY e.created_at DESC`;
  const label: Record<string, string> = { draft: "Brouillon", published: "En vente", cancelled: "Annulé" };
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">Espace organisateur</h1>
          <div className="flex gap-2">
            <Button asChild variant="outline"><Link href="/organisateur/versements">Mes versements</Link></Button>
            <Button asChild><Link href="/organisateur/nouveau"><Plus /> Créer un événement</Link></Button>
          </div>
        </div>
        <p className="text-muted-foreground mt-2 text-sm">Vous vendez vos billets, notre commission est de {note}.</p>
        {rows.length === 0 ? (
          <p className="text-muted-foreground mt-10">Vous n&apos;avez pas encore créé d&apos;événement.</p>
        ) : (
          <ul className="mt-8 space-y-3">
            {rows.map((e) => (
              <li key={e.id}>
                <Link href={`/organisateur/${e.id}`} className="bg-card block rounded-xl border p-4 hover:border-primary">
                  <div className="flex items-center justify-between gap-2"><span className="font-semibold">{e.title}</span><Badge variant={e.status === "published" ? "success" : "secondary"}>{label[e.status]}</Badge></div>
                  <div className="text-muted-foreground mt-1 text-sm">{fmtEventDay(e.startsAt)} · {e.sold} billet(s) vendu(s) · ventes {formatUsdCents(e.gross)} · à recevoir {formatUsdCents(e.gross - e.commission)}</div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
