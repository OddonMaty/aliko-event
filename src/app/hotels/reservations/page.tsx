import type { Metadata } from "next";
import Link from "next/link";

import { CancelHotelBooking } from "@/components/cancel-hotel-booking";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { BOOKING_STATUS } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mes réservations d'hôtel", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MyHotelBookings() {
  const t = await getT();
  const user = await requireUser("/hotels/reservations");
  const rows = await q<{ id: string; reference: string; hotel_id: string; hotel: string; city: string; room: string | null; check_in: string; check_out: string; guests: number; status: string; admin_note: string; est: number; address: string; phone: string }>`
    SELECT b.id::text AS id, b.reference, h.id::text AS hotel_id, h.name AS hotel, h.city, r.name AS room, b.check_in::text AS check_in, b.check_out::text AS check_out, b.guests,
           b.status, b.admin_note, b.estimated_usd_cents AS est, h.address, h.phone
    FROM hotel_bookings b JOIN hotels h ON h.id = b.hotel_id LEFT JOIN hotel_rooms r ON r.id = b.room_id
    WHERE b.user_id = ${user.id} ORDER BY b.created_at DESC LIMIT 50`;
  const tone: Record<string, string> = { pending: "bg-amber-500/15 text-amber-600", confirmed: "bg-emerald-500/15 text-emerald-600", declined: "bg-destructive/15 text-destructive", cancelled: "bg-muted text-muted-foreground" };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-2xl font-semibold">{t("Mes réservations d'hôtel", "My hotel bookings")}</h1>
        {rows.length === 0 ? (
          <div className="mt-8 text-center">
            <p className="text-muted-foreground">{t("Vous n'avez pas encore de réservation.", "You have no bookings yet.")}</p>
            <Button asChild className="mt-4"><Link href="/hotels">{t("Voir les hôtels", "Browse hotels")}</Link></Button>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {rows.map((b) => (
              <li key={b.id} className="bg-card rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/hotels/${b.hotel_id}`} className="font-semibold underline-offset-4 hover:underline">{b.hotel}</Link>
                    <p className="text-muted-foreground text-sm">{b.city}{b.room ? ` · ${b.room}` : ""}</p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", tone[b.status])}>{t(BOOKING_STATUS[b.status]?.fr ?? b.status, BOOKING_STATUS[b.status]?.en ?? b.status)}</span>
                </div>
                <p className="mt-2 text-sm">{b.check_in} → {b.check_out} · {t(`${b.guests} pers.`, `${b.guests} guest(s)`)}{b.est ? ` · ${t("estimation", "estimate")} ${formatUsdCents(b.est)}` : ""}</p>
                {b.admin_note && <p className="bg-accent/30 mt-2 rounded-lg border p-2.5 text-sm">{b.admin_note}</p>}
                {b.status === "confirmed" && <p className="text-muted-foreground mt-2 text-xs">{[b.address, b.phone].filter(Boolean).join(" · ")} — {t("paiement à l'hôtel", "pay at the hotel")}</p>}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground text-xs">{t("Réf.", "Ref.")} {b.reference}</span>
                  {(b.status === "pending" || b.status === "confirmed") && <CancelHotelBooking id={b.id} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
