import { q } from "@/lib/db";
import { MAX_NIGHTS } from "@/lib/hotels";
import { handle, json } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { usdCdfRate } from "@/lib/money";
import { HttpError } from "@/lib/security";

// Fiche d'un hôtel publié : photos, équipements, chambres avec prix par nuit. Aucune coordonnée de l'hôtel.
export const GET = handle(async (_req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Hôtel introuvable");
  const hotel = (await q`
    SELECT id::text AS id, name, city, address, description, stars, amenities, photos FROM hotels WHERE id = ${id} AND published`)[0];
  if (!hotel) throw new HttpError(404, "Hôtel introuvable");
  const rooms = await q`
    SELECT id::text AS id, name, description, price_usd_cents AS "priceUsdCents", capacity FROM hotel_rooms WHERE hotel_id = ${id} ORDER BY price_usd_cents, name`;
  return json({ hotel, rooms, rate: usdCdfRate(), maxNights: MAX_NIGHTS });
});
