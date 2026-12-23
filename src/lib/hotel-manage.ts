import { q } from "./db";
import { emailGuestDecision, nightsBetween, todayIso } from "./hotels";
import { audit, HttpError } from "./security";

/** Hôtels qu'un compte gère (rôle hotelier, périmètre = id de l'hôtel). L'admin voit tous les hôtels. */
export async function managedHotels(userId: string, isAdmin: boolean): Promise<{ id: string; name: string; city: string; published: boolean; pending: number }[]> {
  if (isAdmin) {
    return q`
      SELECT h.id::text AS id, h.name, h.city, h.published,
             (SELECT count(*)::int FROM hotel_bookings b WHERE b.hotel_id = h.id AND b.status = 'pending') AS pending
      FROM hotels h ORDER BY h.name`;
  }
  return q`
    SELECT h.id::text AS id, h.name, h.city, h.published,
           (SELECT count(*)::int FROM hotel_bookings b WHERE b.hotel_id = h.id AND b.status = 'pending') AS pending
    FROM hotels h JOIN user_roles r ON r.scope_id = h.id AND r.user_id = ${userId} AND r.role = 'hotelier'
    ORDER BY h.name`;
}

export async function assertManagesHotel(hotelId: string, userId: string, isAdmin: boolean) {
  const h = (await managedHotels(userId, isAdmin)).find((x) => x.id === hotelId);
  if (!h) throw new HttpError(404, "Hôtel introuvable");
  return h;
}

/** Confirme ou refuse une demande en attente de l'un de ses hôtels ; le client est prévenu par e-mail. */
export async function decideHotelBooking(actor: { id: string; isAdmin: boolean }, bookingId: string, decision: "confirmed" | "declined", note: string): Promise<void> {
  const b = (await q<{ hotel_id: string }>`SELECT hotel_id::text AS hotel_id FROM hotel_bookings WHERE id = ${bookingId}`)[0];
  if (!b) throw new HttpError(404, "Demande introuvable");
  await assertManagesHotel(b.hotel_id, actor.id, actor.isAdmin);
  const rows = await q<{ id: string }>`
    UPDATE hotel_bookings SET status = ${decision}, admin_note = ${note.slice(0, 500)}, decided_by = ${actor.id}, updated_at = now()
    WHERE id = ${bookingId} AND status = 'pending' RETURNING id::text AS id`;
  if (!rows[0]) throw new HttpError(409, "Demande déjà traitée");
  await audit(actor.id, `hotel.booking.${decision}`, "hotel_booking", bookingId);
  await emailGuestDecision(bookingId);
}

export interface VoucherInfo {
  id: string; reference: string; status: string; guestName: string; phone: string; room: string | null;
  checkIn: string; checkOut: string; nights: number; guests: number; checkedInAt: string | null;
  /** « ok » : arrivée enregistrable ; sinon la raison pour laquelle le bon n'est pas valable. */
  verdict: "ok" | "already" | "not_confirmed" | "ended";
}

/** Retrouve un bon par sa référence (lue sur le QR) dans un hôtel que l'on gère ; avec `confirm`, enregistre l'arrivée. */
export async function voucherCheck(actor: { id: string; isAdmin: boolean }, hotelId: string, rawReference: string, confirm: boolean): Promise<VoucherInfo> {
  await assertManagesHotel(hotelId, actor.id, actor.isAdmin);
  const reference = rawReference.trim().toUpperCase();
  const r = (await q<Omit<VoucherInfo, "nights" | "verdict">>`
    SELECT b.id::text AS id, b.reference, b.status, b.guest_name AS "guestName", b.phone, r.name AS room,
           b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.checked_in_at::text AS "checkedInAt"
    FROM hotel_bookings b LEFT JOIN hotel_rooms r ON r.id = b.room_id
    WHERE b.hotel_id = ${hotelId} AND b.reference = ${reference}`)[0];
  if (!r) throw new HttpError(404, "Bon inconnu dans cet hôtel");
  let verdict: VoucherInfo["verdict"] = "ok";
  if (r.status !== "confirmed") verdict = "not_confirmed";
  else if (r.checkOut < todayIso()) verdict = "ended";
  else if (r.checkedInAt) verdict = "already";
  let checkedInAt = r.checkedInAt;
  if (confirm && verdict === "ok") {
    const u = await q<{ at: string }>`UPDATE hotel_bookings SET checked_in_at = now(), updated_at = now() WHERE id = ${r.id} AND status = 'confirmed' AND checked_in_at IS NULL RETURNING checked_in_at::text AS at`;
    if (!u[0]) verdict = "already";
    else { checkedInAt = u[0].at; await audit(actor.id, "hotel.booking.checkin", "hotel_booking", r.id); }
  }
  return { ...r, checkedInAt, nights: nightsBetween(r.checkIn, r.checkOut), verdict };
}
