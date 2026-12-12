import { randomBytes } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { esc } from "@/lib/email";
import { DATE_RE, emailAdmins, MAX_NIGHTS, nightsBetween, todayIso } from "@/lib/hotels";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { isUuid } from "@/lib/invitations";

const schema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  checkIn: z.string().regex(DATE_RE),
  checkOut: z.string().regex(DATE_RE),
  guests: z.number().int().min(1).max(20),
  guestName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[+0-9 ().-]{6,20}$/),
  note: z.string().trim().max(500).default(""),
});

// Demande de réservation (aucun paiement en ligne) : l'administrateur confirme ensuite avec l'hôtel.
export const POST = handle(async (req, ctx) => {
  const t = await getT();
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`hotel-book:${user.id}`, 10, 3600);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, t("Hôtel introuvable", "Hotel not found"));
  const b = schema.parse(await readJson(req));

  const today = todayIso();
  const nights = nightsBetween(b.checkIn, b.checkOut);
  if (Number.isNaN(nights) || b.checkIn < today) throw new HttpError(400, t("La date d'arrivée doit être aujourd'hui ou plus tard", "Check-in must be today or later"));
  if (nights < 1) throw new HttpError(400, t("La date de départ doit suivre la date d'arrivée", "Check-out must be after check-in"));
  if (nights > MAX_NIGHTS) throw new HttpError(400, t(`Séjour limité à ${MAX_NIGHTS} nuits`, `Stay limited to ${MAX_NIGHTS} nights`));

  const hotel = (await q<{ name: string }>`SELECT name FROM hotels WHERE id = ${id} AND published`)[0];
  if (!hotel) throw new HttpError(404, t("Hôtel introuvable", "Hotel not found"));

  let estimate = 0;
  let roomName = "";
  if (b.roomId) {
    const room = (await q<{ name: string; price: number; capacity: number }>`SELECT name, price_usd_cents AS price, capacity FROM hotel_rooms WHERE id = ${b.roomId} AND hotel_id = ${id}`)[0];
    if (!room) throw new HttpError(400, t("Chambre inconnue", "Unknown room"));
    if (b.guests > room.capacity) throw new HttpError(400, t(`Cette chambre accepte ${room.capacity} personne(s) au maximum`, `This room sleeps ${room.capacity} at most`));
    estimate = room.price * nights;
    roomName = room.name;
  }

  // Évite les doublons : même client, même hôtel, mêmes dates, demande déjà en attente.
  const dup = await q<{ id: string }>`
    SELECT id::text AS id FROM hotel_bookings WHERE user_id = ${user.id} AND hotel_id = ${id} AND check_in = ${b.checkIn} AND check_out = ${b.checkOut} AND status = 'pending'`;
  if (dup[0]) throw new HttpError(409, t("Vous avez déjà une demande en attente pour ces dates", "You already have a pending request for these dates"));

  const reference = `AH-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`.toUpperCase();
  const rows = await q<{ id: string }>`
    INSERT INTO hotel_bookings (reference, hotel_id, room_id, user_id, guest_name, phone, check_in, check_out, guests, note, estimated_usd_cents)
    VALUES (${reference}, ${id}, ${b.roomId ?? null}, ${user.id}, ${b.guestName}, ${b.phone}, ${b.checkIn}, ${b.checkOut}, ${b.guests}, ${b.note}, ${estimate})
    RETURNING id::text AS id`;
  await audit(user.id, "hotel.booking.requested", "hotel_booking", rows[0].id, { hotel: id, nights });

  await emailAdmins(
    `Nouvelle demande de réservation : ${hotel.name}`,
    `<p><strong>${esc(b.guestName)}</strong> (${esc(b.phone)}) demande ${esc(hotel.name)}${roomName ? ` — ${esc(roomName)}` : ""}<br/>${b.checkIn} → ${b.checkOut} (${nights} nuit(s)), ${b.guests} personne(s)${estimate ? ` · env. ${formatUsdCents(estimate)}` : ""}.</p>${b.note ? `<p>${esc(b.note)}</p>` : ""}<p>Réf. ${reference}</p>`,
  );
  return json({ id: rows[0].id, reference });
});
