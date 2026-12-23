import { q } from "@/lib/db";
import { AMENITIES } from "@/lib/hotels";
import { handle, json } from "@/lib/http";
import { usdCdfRate } from "@/lib/money";

// Liste des hôtels publiés (public). Les coordonnées de l'hôtel (téléphone, WhatsApp, e-mail) ne sont jamais renvoyées.
// Filtres : ville, équipements (tous requis). Le prix « dès » est la chambre la moins chère par nuit.
export const GET = handle(async (req) => {
  const sp = new URL(req.url).searchParams;
  const city = (sp.get("city") ?? "").trim().slice(0, 60);
  const wanted = (sp.get("amenities") ?? "").split(",").map((a) => a.trim()).filter((a) => (AMENITIES as readonly string[]).includes(a));
  const hotels = await q<{ id: string; name: string; city: string; address: string; stars: number; amenities: string[]; photo: string | null; photos: number; fromUsdCents: number | null; rooms: number }>`
    SELECT h.id::text AS id, h.name, h.city, h.address, h.stars, h.amenities, h.photos->>0 AS photo, jsonb_array_length(h.photos)::int AS photos,
           (SELECT min(price_usd_cents) FROM hotel_rooms r WHERE r.hotel_id = h.id)::int AS "fromUsdCents",
           (SELECT count(*) FROM hotel_rooms r WHERE r.hotel_id = h.id)::int AS rooms
    FROM hotels h
    WHERE h.published AND (${city} = '' OR lower(h.city) = lower(${city})) AND h.amenities @> ${JSON.stringify(wanted)}::jsonb
    ORDER BY h.stars DESC, h.name LIMIT 100`;
  const cities = await q<{ city: string }>`SELECT DISTINCT city FROM hotels WHERE published ORDER BY city`;
  return json({ hotels, cities: cities.map((c) => c.city), amenities: AMENITIES, rate: usdCdfRate() });
});
