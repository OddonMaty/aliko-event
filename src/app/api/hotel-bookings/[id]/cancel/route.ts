import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { emailAdmins } from "@/lib/hotels";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

// Le client annule sa demande (en attente ou confirmée) ; l'administrateur est prévenu.
export const POST = handle(async (req, ctx) => {
  const t = await getT();
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`hotel-cancel:${user.id}`, 20, 3600);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, t("Réservation introuvable", "Booking not found"));
  const rows = await q<{ reference: string; hotel: string; was: string }>`
    UPDATE hotel_bookings b SET status = 'cancelled', updated_at = now()
    FROM hotels h
    WHERE b.id = ${id} AND b.user_id = ${user.id} AND b.status IN ('pending','confirmed') AND h.id = b.hotel_id
    RETURNING b.reference, h.name AS hotel, 'ok' AS was`;
  if (!rows[0]) throw new HttpError(404, t("Réservation introuvable ou déjà clôturée", "Booking not found or already closed"));
  await audit(user.id, "hotel.booking.cancelled", "hotel_booking", id);
  await emailAdmins(`Réservation annulée par le client : ${rows[0].hotel}`, `<p>Le client a annulé la réservation ${rows[0].reference} (${rows[0].hotel}). Prévenez l'hôtel si elle était confirmée.</p>`);
  return json({ ok: true });
});
