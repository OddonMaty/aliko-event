import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/admin";
import { q } from "@/lib/db";
import { waLink } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { decideBooking } from "../hotel-actions";
import { PageTitle } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminHotelBookings() {
  const t = await getT();
  const rows = await q<{ id: string; reference: string; status: string; guest_name: string; phone: string; email: string; hotel: string; hphone: string; hwa: string; room: string | null; check_in: string; check_out: string; guests: number; note: string; admin_note: string; est: number; created_at: string }>`
    SELECT b.id::text AS id, b.reference, b.status, b.guest_name, b.phone, u.email, h.name AS hotel, h.phone AS hphone, h.whatsapp AS hwa, r.name AS room,
           b.check_in::text AS check_in, b.check_out::text AS check_out, b.guests, b.note, b.admin_note, b.estimated_usd_cents AS est, b.created_at::text AS created_at
    FROM hotel_bookings b JOIN hotels h ON h.id = b.hotel_id JOIN users u ON u.id = b.user_id LEFT JOIN hotel_rooms r ON r.id = b.room_id
    ORDER BY (b.status = 'pending') DESC, b.created_at DESC LIMIT 100`;
  const label: Record<string, string> = { pending: t("À traiter", "To handle"), confirmed: t("Confirmée", "Confirmed"), declined: t("Refusée", "Declined"), cancelled: t("Annulée par le client", "Cancelled by customer") };

  return (
    <>
      <PageTitle title={t("Réservations d'hôtel", "Hotel bookings")} hint={t("Contactez l'hôtel (téléphone ou WhatsApp), puis confirmez ou refusez : le client est prévenu par e-mail.", "Contact the hotel (phone or WhatsApp), then confirm or decline: the customer is emailed.")} />
      {rows.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucune demande pour le moment.", "No requests yet.")}</p>
      ) : (
        <div className="space-y-3">
          {rows.map((b) => {
            const wa = waLink(b.hwa);
            return (
              <div key={b.id} className="bg-card rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{b.hotel}{b.room ? ` · ${b.room}` : ""}</p>
                    <p className="text-muted-foreground text-xs">{b.check_in} → {b.check_out} · {b.guests} {t("pers.", "guest(s)")}{b.est ? ` · ${t("estimation", "estimate")} ${formatUsdCents(b.est)}` : ""}</p>
                  </div>
                  <span className={b.status === "pending" ? "text-amber-600 text-xs font-medium" : "text-muted-foreground text-xs"}>{label[b.status] ?? b.status}</span>
                </div>
                <p className="mt-2 text-sm">{b.guest_name} · <a className="text-primary underline-offset-4 hover:underline" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>{b.phone}</a> · {b.email}</p>
                {b.note && <p className="bg-accent/30 mt-2 rounded-lg border p-2.5 text-sm">{b.note}</p>}
                <p className="text-muted-foreground mt-2 text-xs">
                  {t("Hôtel :", "Hotel:")} {b.hphone || "—"}{wa && <> · <a className="text-primary underline-offset-4 hover:underline" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a></>} · {t("Réf.", "Ref.")} {b.reference} · {fmtDateTime(b.created_at, t.lang)}
                </p>
                {b.admin_note && b.status !== "pending" && <p className="mt-2 text-sm"><span className="text-muted-foreground">{t("Message envoyé :", "Message sent:")}</span> {b.admin_note}</p>}
                {b.status === "pending" && (
                  <form action={decideBooking} className="mt-3 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="bookingId" value={b.id} />
                    <input name="note" maxLength={500} placeholder={t("Message pour le client (facultatif)", "Message for the customer (optional)")} className="bg-background h-10 min-w-0 flex-1 rounded-md border px-3 text-sm" />
                    <Button type="submit" name="decision" value="confirmed" size="sm"><Check className="size-4" />{t("Confirmer", "Confirm")}</Button>
                    <Button type="submit" name="decision" value="declined" size="sm" variant="outline"><X className="size-4" />{t("Refuser", "Decline")}</Button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
