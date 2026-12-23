import { randomUUID } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { getSql, q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { getSettings } from "@/lib/settings";
import { CITIES } from "@/lib/transport";
import { assertManagesCompany, managedCompanies } from "@/lib/transport-company";
import { companyBalances } from "@/lib/transport-payouts";

// Espace compagnie : mes départs (à venir et récents) avec ventes, et création d'un départ.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const admin = hasRole(user);
  const companies = await managedCompanies(user.id, admin);
  if (companies.length === 0) return json({ companies: [], trips: [], commission: null, balances: [] });
  const commission = (await getSettings()).transport;
  const ids = companies.map((c) => c.id);
  const trips = await q`
    SELECT t.id::text AS id, t.company_id::text AS "companyId", c.name AS company, t.mode, t.vessel, t.from_city AS "fromCity", t.to_city AS "toCity",
      t.departs_at::text AS "departsAt", t.arrives_at::text AS "arrivesAt", t.status, t.delay_minutes AS "delayMinutes",
      (SELECT count(*)::int FROM transport_tickets k WHERE k.trip_id = t.id AND k.status <> 'void') AS sold,
      (SELECT count(*)::int FROM transport_tickets k WHERE k.trip_id = t.id AND k.status = 'boarded') AS boarded,
      (SELECT COALESCE(sum(quantity),0)::int FROM transport_classes x WHERE x.trip_id = t.id) AS capacity,
      (SELECT COALESCE(sum(total_usd_cents),0)::int FROM transport_orders o WHERE o.trip_id = t.id AND o.status = 'paid') AS "grossUsdCents"
    FROM transport_trips t JOIN transport_companies c ON c.id = t.company_id
    WHERE t.company_id = ANY(${ids}::uuid[]) AND t.departs_at > now() - interval '3 days'
    ORDER BY t.departs_at LIMIT 150`;
  const balances = await companyBalances(ids);
  return json({ companies, trips, commission, balances });
});

const place = z.string().trim().max(80);
const schema = z.object({
  companyId: z.string().uuid(),
  mode: z.enum(["boat", "bus"]),
  vessel: z.string().trim().min(2).max(60),
  fromCity: z.enum(CITIES),
  fromPlace: place.default(""),
  toCity: z.enum(CITIES),
  toPlace: place.default(""),
  departsAt: z.string().datetime(),
  arrivesAt: z.string().datetime(),
  stops: z.number().int().min(0).max(10).default(0),
  notes: z.string().trim().max(300).default(""),
  publish: z.boolean().default(true),
  classes: z.array(z.object({
    name: z.string().trim().min(2).max(40),
    priceUsdCents: z.number().int().min(50).max(100_000),
    quantity: z.number().int().min(1).max(2000),
  })).min(1).max(6),
});

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-create:${user.id}`, 60, 3600);
  const b = schema.parse(await readJson(req));
  const company = await assertManagesCompany(b.companyId, user.id, hasRole(user));
  if (b.fromCity === b.toCity) throw new HttpError(400, "Le départ et l'arrivée doivent être différents");
  if (company.mode !== "both" && company.mode !== b.mode) throw new HttpError(400, company.mode === "boat" ? "Cette compagnie ne fait que du bateau" : "Cette compagnie ne fait que du bus");
  const dep = Date.parse(b.departsAt), arr = Date.parse(b.arrivesAt);
  if (dep < Date.now() + 60 * 60_000) throw new HttpError(400, "Le départ doit être dans plus d'une heure");
  if (arr <= dep) throw new HttpError(400, "L'arrivée doit être après le départ");
  if (arr - dep > 72 * 3600_000) throw new HttpError(400, "Durée du trajet trop longue");
  const names = b.classes.map((c) => c.name.toLowerCase());
  if (new Set(names).size !== names.length) throw new HttpError(400, "Deux classes portent le même nom");

  const sql = getSql();
  const id = randomUUID();
  await sql.transaction([
    sql`INSERT INTO transport_trips (id, company_id, mode, vessel, from_city, from_place, to_city, to_place, departs_at, arrives_at, stops, notes, status)
        VALUES (${id}::uuid, ${b.companyId}::uuid, ${b.mode}, ${b.vessel}, ${b.fromCity}, ${b.fromPlace}, ${b.toCity}, ${b.toPlace},
                ${new Date(dep).toISOString()}::timestamptz, ${new Date(arr).toISOString()}::timestamptz, ${b.stops}::int, ${b.notes}, ${b.publish ? "published" : "draft"})`,
    ...b.classes.map((c, i) => sql`INSERT INTO transport_classes (trip_id, name, price_usd_cents, quantity, position)
        VALUES (${id}::uuid, ${c.name}, ${c.priceUsdCents}::int, ${c.quantity}::int, ${i}::int)`),
  ]);
  await audit(user.id, "transport.trip.created", "transport_trip", id, { company: b.companyId, publish: b.publish });
  return json({ id }, 201);
});
