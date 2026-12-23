import { randomBytes, randomUUID } from "node:crypto";

import { getSql, q } from "./db";
import { audit, HttpError } from "./security";
import { isTestPayments } from "./testmode";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Voyages (étape 5) : bateau sur les lacs, bus sur la route. Le prix est toujours recalculé côté serveur. */
export const TRANSPORT_HOLD_MINUTES = 15;
export const MAX_PASSENGERS = 6;
/** La vente ferme peu avant le départ. */
export const SALES_CLOSE_MINUTES = 30;

export const CITIES = ["Kalemie", "Uvira", "Bukavu", "Goma"] as const;
export const ID_TYPES = ["electeur", "passeport", "permis", "autre"] as const;
export type IdType = (typeof ID_TYPES)[number];
export const ID_LABELS: Record<IdType, string> = { electeur: "Carte d'électeur", passeport: "Passeport", permis: "Permis de conduire", autre: "Autre pièce officielle" };

export const newTransportCode = () => `TR-${randomBytes(9).toString("hex").toUpperCase()}`;
export const isTransportCode = (s: string) => /^TR-[0-9A-F]{18}$/.test(s);

export interface ClassAvail { id: string; name: string; price_usd_cents: number; quantity: number; sold: number; held: number; left: number }
export interface Passenger { fullName: string; phone: string; idType: IdType; idNumber: string; emergencyName: string; emergencyPhone: string }

export interface TripRow {
  id: string; company_id: string; company: string; mode: "boat" | "bus"; vessel: string;
  from_city: string; from_place: string; to_city: string; to_place: string;
  departs_at: string; arrives_at: string; stops: number; notes: string; status: "draft" | "published" | "cancelled";
  is_demo: boolean; delay_minutes: number; delay_note: string | null;
}

export async function findTrip(id: string): Promise<TripRow | null> {
  if (!UUID_RE.test(id)) return null;
  const rows = await q<TripRow>`
    SELECT t.id::text AS id, t.company_id::text AS company_id, c.name AS company, t.mode, t.vessel, t.from_city, t.from_place, t.to_city, t.to_place,
      t.departs_at::text AS departs_at, t.arrives_at::text AS arrives_at, t.stops, t.notes, t.status, c.is_demo, t.delay_minutes, t.delay_note
    FROM transport_trips t JOIN transport_companies c ON c.id = t.company_id WHERE t.id = ${id}`;
  return rows[0] ?? null;
}

/** Classes d'un départ avec les places restantes (vendues + retenues par un paiement en cours). */
export async function tripClasses(tripId: string): Promise<ClassAvail[]> {
  const rows = await q<Omit<ClassAvail, "left">>`
    SELECT k.id::text AS id, k.name, k.price_usd_cents, k.quantity,
      (SELECT count(*)::int FROM transport_tickets x WHERE x.class_id = k.id AND x.status <> 'void') AS sold,
      (SELECT COALESCE(sum((i->>'qty')::int), 0)::int FROM transport_orders o, jsonb_array_elements(o.items) i
        WHERE o.trip_id = k.trip_id AND o.status = 'pending' AND o.created_at > now() - interval '15 minutes' AND i->>'classId' = k.id::text) AS held
    FROM transport_classes k WHERE k.trip_id = ${tripId} ORDER BY k.position, k.created_at`;
  return rows.map((r) => ({ ...r, left: Math.max(0, r.quantity - r.sold - r.held) }));
}

/** Un départ est vendable s'il est publié, non annulé et pas trop proche. */
export const isSellable = (t: Pick<TripRow, "status" | "departs_at">) =>
  t.status === "published" && Date.parse(t.departs_at) > Date.now() + SALES_CLOSE_MINUTES * 60_000;

/** Forme envoyée à l'app pour un départ. */
export function tripPayload(t: TripRow, classes: ClassAvail[]) {
  return {
    id: t.id, company: t.company, mode: t.mode, vessel: t.vessel,
    fromCity: t.from_city, fromPlace: t.from_place, toCity: t.to_city, toPlace: t.to_place,
    departsAt: t.departs_at, arrivesAt: t.arrives_at, stops: t.stops, notes: t.notes, status: t.status,
    delayMinutes: t.delay_minutes, delayNote: t.delay_note,
    sellable: isSellable(t),
    classes: classes.map((c) => ({ id: c.id, name: c.name, priceUsdCents: c.price_usd_cents, left: c.left })),
  };
}

/** Passe la commande en « payée » et émet un billet par passager (une seule fois). */
export async function markTransportOrderPaid(orderId: string, providerRef = "TEST") {
  const sql = getSql();
  const upd = await q<{ id: string; trip_id: string; buyer_id: string; items: { classId: string; qty: number }[]; passengers: Passenger[] }>`
    UPDATE transport_orders SET status = 'paid', paid_at = now()
    WHERE id = ${orderId} AND status IN ('pending','failed') RETURNING id, trip_id, buyer_id, items, passengers`;
  const o = upd[0];
  if (!o) return false;
  const stmts: ReturnType<typeof sql>[] = [];
  let n = 0;
  for (const it of o.items) {
    for (let k = 0; k < it.qty; k++) {
      const p = o.passengers[n++];
      stmts.push(sql`INSERT INTO transport_tickets (order_id, trip_id, class_id, buyer_id, code, full_name, phone, id_type, id_number, emergency_name, emergency_phone)
                     VALUES (${o.id}, ${o.trip_id}, ${it.classId}, ${o.buyer_id}, ${newTransportCode()}, ${p.fullName}, ${p.phone}, ${p.idType}, ${p.idNumber}, ${p.emergencyName}, ${p.emergencyPhone})`);
    }
  }
  if (stmts.length) await sql.transaction(stmts);
  await audit("system", "transport_order.paid", "transport_order", orderId, { provider: providerRef, tickets: n });
  return true;
}

/** Accès d'un compte à un départ : gestionnaire de la compagnie (portail) ou agent d'embarquement. L'admin passe partout. */
export async function assertCompanyAccess(tripId: string, userId: string, isAdmin: boolean, need: "manager" | "agent" = "agent") {
  const trip = await findTrip(tripId);
  if (!trip) throw new HttpError(404, "Départ introuvable");
  if (isAdmin) return trip;
  const wanted = need === "manager" ? ["transport_company"] : ["transport_company", "boarding_agent"];
  const r = await q`SELECT 1 FROM user_roles WHERE user_id = ${userId} AND role = ANY(${wanted}::text[]) AND scope_id = ${trip.company_id}::uuid`;
  if (!r[0]) throw new HttpError(404, "Départ introuvable");
  return trip;
}

// ─── Départs de démonstration (mode test uniquement) ───────────────────────────────────────────────
// Tant que les paiements sont simulés, quelques départs fictifs de la compagnie « Aliko Démo » permettent de tester le parcours.
// Ils disparaissent dès que les paiements réels sont activés (la recherche ignore alors les compagnies de démo).
const DEMO: { mode: "boat" | "bus"; vessel: string; from: string; fromPlace: string; to: string; toPlace: string; hour: number; minutes: number; stops: number; classes: [string, number, number][] }[] = [
  { mode: "boat", vessel: "MV Démo Tanganyika", from: "Kalemie", fromPlace: "Port de Kalemie", to: "Uvira", toPlace: "Port d'Uvira", hour: 6, minutes: 870, stops: 0, classes: [["VIP / Cabine", 4500, 8], ["Standard", 3000, 40]] },
  { mode: "boat", vessel: "MV Démo Uvira", from: "Uvira", fromPlace: "Port d'Uvira", to: "Kalemie", toPlace: "Port de Kalemie", hour: 7, minutes: 900, stops: 1, classes: [["Standard", 3000, 40]] },
  { mode: "bus", vessel: "Bus Démo Express", from: "Uvira", fromPlace: "Gare routière d'Uvira", to: "Bukavu", toPlace: "Gare routière de Bukavu", hour: 8, minutes: 180, stops: 0, classes: [["Confort", 1500, 20], ["Standard", 1000, 40]] },
  { mode: "bus", vessel: "Bus Démo Express", from: "Bukavu", fromPlace: "Gare routière de Bukavu", to: "Uvira", toPlace: "Gare routière d'Uvira", hour: 13, minutes: 180, stops: 0, classes: [["Standard", 1000, 40]] },
  { mode: "boat", vessel: "Vedette Démo Kivu", from: "Bukavu", fromPlace: "Port de Bukavu", to: "Goma", toPlace: "Port de Goma", hour: 9, minutes: 240, stops: 0, classes: [["Standard", 2500, 30]] },
  { mode: "bus", vessel: "Bus Démo Grands Lacs", from: "Bukavu", fromPlace: "Gare routière de Bukavu", to: "Goma", toPlace: "Gare routière de Goma", hour: 6, minutes: 360, stops: 1, classes: [["Standard", 2000, 40]] },
];

/** Crée, si besoin, des départs de démonstration pour les 7 prochains jours (mode test seulement). */
export async function ensureDemoTrips(): Promise<void> {
  if (!isTestPayments()) return;
  const co = await q<{ id: string }>`SELECT id::text AS id FROM transport_companies WHERE is_demo = true LIMIT 1`;
  if (!co[0]) return;
  const have = await q<{ n: number }>`SELECT count(*)::int AS n FROM transport_trips WHERE company_id = ${co[0].id}::uuid AND departs_at > now() + interval '2 days'`;
  if ((have[0]?.n ?? 0) >= 6) return;
  const sql = getSql();
  const stmts: ReturnType<typeof sql>[] = [];
  // Lubumbashi = UTC+2, sans heure d'été : on calcule les départs en UTC à partir de la date locale.
  const local = new Date(Date.now() + 2 * 3600_000);
  const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  for (let day = 1; day <= 7; day++) {
    for (const d of DEMO) {
      const dep = new Date(base + day * 86_400_000 + (d.hour - 2) * 3600_000);
      const arr = new Date(dep.getTime() + d.minutes * 60_000);
      const id = randomUUID();
      stmts.push(sql`INSERT INTO transport_trips (id, company_id, mode, vessel, from_city, from_place, to_city, to_place, departs_at, arrives_at, stops)
        SELECT ${id}::uuid, ${co[0].id}::uuid, ${d.mode}, ${d.vessel}, ${d.from}, ${d.fromPlace}, ${d.to}, ${d.toPlace}, ${dep.toISOString()}::timestamptz, ${arr.toISOString()}::timestamptz, ${d.stops}::int
        WHERE NOT EXISTS (SELECT 1 FROM transport_trips z WHERE z.company_id = ${co[0].id}::uuid AND z.vessel = ${d.vessel} AND z.from_city = ${d.from} AND z.to_city = ${d.to} AND z.departs_at = ${dep.toISOString()}::timestamptz)`);
      d.classes.forEach(([name, price, qty], i) => stmts.push(sql`INSERT INTO transport_classes (trip_id, name, price_usd_cents, quantity, position)
        SELECT ${id}::uuid, ${name}, ${price}::int, ${qty}::int, ${i}::int WHERE EXISTS (SELECT 1 FROM transport_trips WHERE id = ${id}::uuid)`));
    }
  }
  await sql.transaction(stmts);
}
