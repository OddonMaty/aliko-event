import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";

import { RefundButton } from "@/components/refund-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { fmtEventDate } from "@/lib/event-format";
import { canSelfRefund } from "@/lib/refunds";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Mes billets", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MyTickets() {
  const user = await requireUser("/billets");
  const hours = (await getSettings()).refunds.windowHours;
  const rows = await q<{ code: string; holder: string | null; status: string; type: string; title: string; slug: string; venue: string; city: string; startsAt: string; orderId: string; orderStatus: string; eventStatus: string; eventCancelled: boolean; total: number; usedInOrder: number }>`
    SELECT k.code, k.holder_name AS holder, k.status, tt.name AS type, e.title, e.slug, e.venue, e.city, e.starts_at::text AS "startsAt",
           o.id::text AS "orderId", o.status AS "orderStatus", e.status AS "eventStatus", (e.cancelled_at IS NOT NULL) AS "eventCancelled", o.total_usd_cents AS total,
           (SELECT count(*)::int FROM tickets x WHERE x.order_id = o.id AND x.status = 'used') AS "usedInOrder"
    FROM tickets k JOIN events e ON e.id = k.event_id JOIN ticket_types tt ON tt.id = k.ticket_type_id JOIN ticket_orders o ON o.id = k.order_id
    WHERE k.buyer_id = ${user.id} AND (k.status <> 'void' OR o.status = 'refunded') ORDER BY e.starts_at, k.created_at`;
  const seen = new Set<string>();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-semibold">Mes billets</h1>
        {rows.length === 0 ? (
          <p className="text-muted-foreground mt-8">Vous n&apos;avez pas encore de billet. <Link href="/evenements" className="text-primary underline">Voir les événements</Link></p>
        ) : (
          <div className="mt-8 space-y-5">
            {rows.map((k) => {
              const refunded = k.orderStatus === "refunded";
              const first = !seen.has(k.orderId);
              seen.add(k.orderId);
              const canRefund = first && k.orderStatus === "paid" && k.usedInOrder === 0 && canSelfRefund(k.startsAt, hours, k.eventStatus);
              return (
              <div key={k.code} className="bg-card flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/tickets/${k.code}/qr`} alt={`QR code du billet ${k.type}`} className={`size-44 shrink-0 rounded-lg border bg-white ${k.status === "used" || refunded ? "opacity-30" : ""}`} />
                <div className="space-y-1">
                  <Link href={`/evenements/${k.slug}`} className="text-lg font-semibold hover:underline">{k.title}</Link>
                  <div className="text-muted-foreground text-sm">{fmtEventDate(k.startsAt)}</div>
                  {(k.venue || k.city) && <div className="text-muted-foreground text-sm">{[k.venue, k.city].filter(Boolean).join(", ")}</div>}
                  <div className="text-sm">{k.type}{k.holder ? ` · ${k.holder}` : ""}</div>
                  <div className={`text-sm font-medium ${k.status === "used" || refunded ? "text-muted-foreground" : "text-primary"}`}>{refunded ? (k.eventCancelled ? "Événement annulé — billet remboursé" : "Billet annulé — remboursé") : k.status === "used" ? "Déjà utilisé" : "Valable — présentez ce QR code à l'entrée"}</div>
                  <div className="text-muted-foreground font-mono text-xs">{k.code}</div>
                  {!refunded && (
                    <a href={`/api/tickets/${k.code}/pdf`} download className="border-input hover:bg-accent mt-2 inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm">
                      <Download className="size-4" /> Télécharger en PDF
                    </a>
                  )}
                  {canRefund && <RefundButton orderId={k.orderId} free={k.total === 0} />}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
