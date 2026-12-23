import { z } from "zod";

import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { isTestPayments } from "@/lib/testmode";
import { CITIES, ensureDemoTrips, MAX_PASSENGERS, SALES_CLOSE_MINUTES, tripClasses, tripPayload, type TripRow } from "@/lib/transport";

const schema = z.object({
  mode: z.enum(["boat", "bus"]),
  from: z.string().trim().min(2).max(60),
  to: z.string().trim().min(2).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  passengers: z.coerce.number().int().min(1).max(MAX_PASSENGERS).default(1),
});

// Recherche de départs (public) : mode, villes, jour (heure de Lubumbashi), nombre de passagers.
// Une ligne par départ avec ses classes ; « available » = la classe a assez de places pour le groupe.
export const GET = handle(async (req) => {
  const p = schema.parse(Object.fromEntries(new URL(req.url).searchParams));
  await ensureDemoTrips().catch((e) => console.error("[transport] démo", e));
  const demo = isTestPayments();
  const rows = await q<TripRow>`
    SELECT t.id::text AS id, t.company_id::text AS company_id, c.name AS company, t.mode, t.vessel, t.from_city, t.from_place, t.to_city, t.to_place,
      t.departs_at::text AS departs_at, t.arrives_at::text AS arrives_at, t.stops, t.notes, t.status, c.is_demo, t.delay_minutes, t.delay_note
    FROM transport_trips t JOIN transport_companies c ON c.id = t.company_id
    WHERE t.status = 'published' AND c.active AND (c.is_demo = false OR ${demo}::boolean)
      AND t.mode = ${p.mode} AND lower(t.from_city) = lower(${p.from}) AND lower(t.to_city) = lower(${p.to})
      AND (t.departs_at AT TIME ZONE 'Africa/Lubumbashi')::date = ${p.date}::date
      AND t.departs_at > now() + make_interval(mins => ${SALES_CLOSE_MINUTES}::int)
    ORDER BY t.departs_at LIMIT 40`;
  const trips = [];
  for (const t of rows) {
    const classes = await tripClasses(t.id);
    const payload = tripPayload(t, classes);
    trips.push({ ...payload, classes: payload.classes.map((c) => ({ ...c, available: c.left >= p.passengers })) });
  }
  return json({ trips, cities: [...CITIES] });
});
