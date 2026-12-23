import { q } from "@/lib/db";
import { assertManagesHotel } from "@/lib/hotel-manage";
import { handle, json } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { requireApiRole, hasRole } from "@/lib/roles";
import { HttpError } from "@/lib/security";
import { nightsBetween } from "@/lib/hotels";

// Espace d'un hôtel : chambres et demandes (les 60 derniers jours et toutes celles à venir), avec les coordonnées du client.
export const GET = handle(async (_req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Hôtel introuvable");
  const user = await requireApiRole("hotelier");
  const hotel = await assertManagesHotel(id, user.id, hasRole(user, "admin"));
  const rooms = await q`SELECT id::text AS id, name, description, price_usd_cents AS "priceUsdCents", capacity FROM hotel_rooms WHERE hotel_id = ${id} ORDER BY price_usd_cents, name`;
  const rows = await q<{ checkIn: string; checkOut: string }>`
    SELECT b.id::text AS id, b.reference, b.status, b.guest_name AS "guestName", b.phone, b.note, b.admin_note AS "hotelNote", r.name AS room,
           b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.estimated_usd_cents AS "estimatedUsdCents",
           b.checked_in_at::text AS "checkedInAt", b.created_at::text AS "createdAt"
    FROM hotel_bookings b LEFT JOIN hotel_rooms r ON r.id = b.room_id
    WHERE b.hotel_id = ${id} AND b.check_out >= current_date - 60
    ORDER BY (b.status = 'pending') DESC, b.check_in DESC LIMIT 300`;
  const bookings = rows.map((b) => ({ ...b, nights: nightsBetween(b.checkIn, b.checkOut) }));
  return json({ hotel, rooms, bookings });
});
