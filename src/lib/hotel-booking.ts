import { randomBytes } from "node:crypto";

import { q } from "./db";
import { esc } from "./email";
import { DATE_RE, emailAdmins, emailHoteliers, MAX_NIGHTS, nightsBetween, todayIso } from "./hotels";
import { getT } from "./i18n-server";
import { formatUsdCents } from "./money";
import { audit, HttpError } from "./security";

export interface BookingInput {
  roomId?: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  guestName: string;
  phone: string;
  note: string;
}

/**
 * Demande de réservation d'hôtel (aucun paiement en ligne) : contrôles, estimation calculée côté serveur,
 * enregistrement, alerte des administrateurs. Partagée par le site (ancienne route) et l'app (API v1).
 */
export async function requestHotelBooking(userId: string, hotelId: string, b: BookingInput): Promise<{ id: string; reference: string }> {
  const t = await getT();
  if (!DATE_RE.test(b.checkIn) || !DATE_RE.test(b.checkOut)) throw new HttpError(400, t("Dates invalides", "Invalid dates"));
  const today = todayIso();
  const nights = nightsBetween(b.checkIn, b.checkOut);
  if (Number.isNaN(nights) || b.checkIn < today) throw new HttpError(400, t("La date d'arrivée doit être aujourd'hui ou plus tard", "Check-in must be today or later"));
  if (nights < 1) throw new HttpError(400, t("La date de départ doit suivre la date d'arrivée", "Check-out must be after check-in"));
  if (nights > MAX_NIGHTS) throw new HttpError(400, t(`Séjour limité à ${MAX_NIGHTS} nuits`, `Stay limited to ${MAX_NIGHTS} nights`));

  const hotel = (await q<{ name: string }>`SELECT name FROM hotels WHERE id = ${hotelId} AND published`)[0];
  if (!hotel) throw new HttpError(404, t("Hôtel introuvable", "Hotel not found"));

  let estimate = 0;
  let roomName = "";
  if (b.roomId) {
    const room = (await q<{ name: string; price: number; capacity: number }>`SELECT name, price_usd_cents AS price, capacity FROM hotel_rooms WHERE id = ${b.roomId} AND hotel_id = ${hotelId}`)[0];
    if (!room) throw new HttpError(400, t("Chambre inconnue", "Unknown room"));
    if (b.guests > room.capacity) throw new HttpError(400, t(`Cette chambre accepte ${room.capacity} personne(s) au maximum`, `This room sleeps ${room.capacity} at most`));
    estimate = room.price * nights;
    roomName = room.name;
  }

  // Évite les doublons : même client, même hôtel, mêmes dates, demande déjà en attente.
  const dup = await q<{ id: string }>`
    SELECT id::text AS id FROM hotel_bookings WHERE user_id = ${userId} AND hotel_id = ${hotelId} AND check_in = ${b.checkIn} AND check_out = ${b.checkOut} AND status = 'pending'`;
  if (dup[0]) throw new HttpError(409, t("Vous avez déjà une demande en attente pour ces dates", "You already have a pending request for these dates"));

  const reference = `AH-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`.toUpperCase();
  const rows = await q<{ id: string }>`
    INSERT INTO hotel_bookings (reference, hotel_id, room_id, user_id, guest_name, phone, check_in, check_out, guests, note, estimated_usd_cents)
    VALUES (${reference}, ${hotelId}, ${b.roomId ?? null}, ${userId}, ${b.guestName}, ${b.phone}, ${b.checkIn}, ${b.checkOut}, ${b.guests}, ${b.note}, ${estimate})
    RETURNING id::text AS id`;
  await audit(userId, "hotel.booking.requested", "hotel_booking", rows[0].id, { hotel: hotelId, nights });

  await emailAdmins(
    `Nouvelle demande de réservation : ${hotel.name}`,
    `<p><strong>${esc(b.guestName)}</strong> (${esc(b.phone)}) demande ${esc(hotel.name)}${roomName ? ` — ${esc(roomName)}` : ""}<br/>${b.checkIn} → ${b.checkOut} (${nights} nuit(s)), ${b.guests} personne(s)${estimate ? ` · env. ${formatUsdCents(estimate)}` : ""}.</p>${b.note ? `<p>${esc(b.note)}</p>` : ""}<p>Réf. ${reference}</p>`,
  );
  await emailHoteliers(
    hotelId,
    `Nouvelle demande de réservation : ${hotel.name}`,
    `<p><strong>${esc(b.guestName)}</strong> demande ${roomName ? `${esc(roomName)}, ` : ""}du ${b.checkIn} au ${b.checkOut} (${nights} nuit(s)), ${b.guests} personne(s).</p><p>Réf. ${reference}</p>`,
  );
  return { id: rows[0].id, reference };
}

/** Le client annule sa demande (en attente ou confirmée) ; l'administrateur est prévenu. */
export async function cancelHotelBooking(userId: string, bookingId: string): Promise<void> {
  const t = await getT();
  const rows = await q<{ reference: string; hotel: string; hotelId: string }>`
    UPDATE hotel_bookings b SET status = 'cancelled', updated_at = now()
    FROM hotels h
    WHERE b.id = ${bookingId} AND b.user_id = ${userId} AND b.status IN ('pending','confirmed') AND h.id = b.hotel_id
    RETURNING b.reference, h.name AS hotel, h.id::text AS "hotelId"`;
  if (!rows[0]) throw new HttpError(404, t("Réservation introuvable ou déjà clôturée", "Booking not found or already closed"));
  await audit(userId, "hotel.booking.cancelled", "hotel_booking", bookingId);
  await emailAdmins(`Réservation annulée par le client : ${rows[0].hotel}`, `<p>Le client a annulé la réservation ${rows[0].reference} (${rows[0].hotel}). Prévenez l'hôtel si elle était confirmée.</p>`);
  await emailHoteliers(rows[0].hotelId, `Réservation annulée par le client : ${rows[0].hotel}`, `<p>Le client a annulé la réservation ${rows[0].reference}.</p>`);
}

export interface MyHotelBooking {
  id: string; reference: string; status: string; hotelId: string; hotel: string; city: string; address: string; photo: string | null;
  room: string | null; checkIn: string; checkOut: string; nights: number; guests: number; note: string; hotelNote: string; estimatedUsdCents: number; createdAt: string;
}

/** Mes demandes de séjour. L'adresse précise n'est donnée qu'une fois la demande confirmée (comme dans l'e-mail de confirmation). */
export async function myHotelBookings(userId: string): Promise<MyHotelBooking[]> {
  const rows = await q<Omit<MyHotelBooking, "nights">>`
    SELECT b.id::text AS id, b.reference, b.status, h.id::text AS "hotelId", h.name AS hotel, h.city,
           CASE WHEN b.status = 'confirmed' THEN h.address ELSE '' END AS address, h.photos->>0 AS photo, r.name AS room,
           b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.note, b.admin_note AS "hotelNote",
           b.estimated_usd_cents AS "estimatedUsdCents", b.created_at::text AS "createdAt"
    FROM hotel_bookings b JOIN hotels h ON h.id = b.hotel_id LEFT JOIN hotel_rooms r ON r.id = b.room_id
    WHERE b.user_id = ${userId}
    ORDER BY b.check_in DESC, b.created_at DESC LIMIT 100`;
  return rows.map((r) => ({ ...r, nights: nightsBetween(r.checkIn, r.checkOut) }));
}
