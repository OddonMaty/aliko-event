import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { getSql, q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { assertCompanyAccess, tripClasses } from "@/lib/transport";

// Détail d'un départ pour la compagnie : ventes, classes et liste COMPLÈTE des passagers (téléphones et contacts d'urgence compris).
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  await rateLimit(`tr-company-get:${user.id}`, 240, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user), "manager");
  const [classes, passengers, sales] = await Promise.all([
    tripClasses(trip.id),
    q`SELECT k.code, k.full_name AS name, k.phone, k.id_type AS "idType", k.id_number AS "idNumber", k.emergency_name AS "emergencyName",
             k.emergency_phone AS "emergencyPhone", cl.name AS "className", k.status
      FROM transport_tickets k JOIN transport_classes cl ON cl.id = k.class_id
      WHERE k.trip_id = ${trip.id}::uuid AND k.status <> 'void' ORDER BY k.full_name`,
    q<{ orders: number; gross: number; commission: number; refunded: number; refunded_pending: number }>`
      SELECT count(*) FILTER (WHERE status = 'paid')::int AS orders,
             COALESCE(sum(total_usd_cents) FILTER (WHERE status = 'paid'), 0)::int AS gross,
             COALESCE(sum(commission_usd_cents) FILTER (WHERE status = 'paid'), 0)::int AS commission,
             COALESCE(sum(total_usd_cents) FILTER (WHERE status = 'refunded'), 0)::int AS refunded,
             COALESCE(sum(total_usd_cents) FILTER (WHERE status = 'refunded' AND refund_done_at IS NULL), 0)::int AS refunded_pending
      FROM transport_orders WHERE trip_id = ${trip.id}::uuid`,
  ]);
  const cancel = (await q<{ cancelled_at: string | null; cancel_reason: string | null }>`SELECT cancelled_at::text AS cancelled_at, cancel_reason FROM transport_trips WHERE id = ${trip.id}::uuid`)[0];
  const s = sales[0];
  return json({
    trip: {
      id: trip.id, company: trip.company, companyId: trip.company_id, mode: trip.mode, vessel: trip.vessel, fromCity: trip.from_city, fromPlace: trip.from_place,
      toCity: trip.to_city, toPlace: trip.to_place, departsAt: trip.departs_at, arrivesAt: trip.arrives_at, stops: trip.stops, notes: trip.notes, status: trip.status,
      delayMinutes: trip.delay_minutes, delayNote: trip.delay_note,
      cancelReason: cancel?.cancel_reason ?? null,
    },
    classes: classes.map((c) => ({ id: c.id, name: c.name, priceUsdCents: c.price_usd_cents, quantity: c.quantity, sold: c.sold, left: c.left })),
    sales: { orders: s?.orders ?? 0, grossUsdCents: s?.gross ?? 0, commissionUsdCents: s?.commission ?? 0, netUsdCents: (s?.gross ?? 0) - (s?.commission ?? 0), refundedUsdCents: s?.refunded ?? 0, refundPendingUsdCents: s?.refunded_pending ?? 0 },
    passengers,
  }, 200, { "Cache-Control": "no-store" });
});

const patch = z.object({
  action: z.enum(["publish", "unpublish"]).optional(),
  vessel: z.string().trim().min(2).max(60).optional(),
  notes: z.string().trim().max(300).optional(),
  departsAt: z.string().datetime().optional(),
  arrivesAt: z.string().datetime().optional(),
  classes: z.array(z.object({ id: z.string().uuid(), quantity: z.number().int().min(1).max(2000).optional(), priceUsdCents: z.number().int().min(50).max(100_000).optional() })).max(6).optional(),
  addClasses: z.array(z.object({ name: z.string().trim().min(2).max(40), priceUsdCents: z.number().int().min(50).max(100_000), quantity: z.number().int().min(1).max(2000) })).max(6).optional(),
  removeClassIds: z.array(z.string().uuid()).max(6).optional(),
});

// Modifier un départ. Les horaires et les prix ne changent plus dès qu'il y a une vente ; le navire, la note et la capacité (jamais sous le nombre vendu) restent modifiables.
export const PATCH = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-company-patch:${user.id}`, 120, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user), "manager");
  if (trip.status === "cancelled") throw new HttpError(409, "Ce départ est annulé");
  const b = patch.parse(await readJson(req));
  const sold = (await q<{ n: number }>`SELECT count(*)::int AS n FROM transport_tickets WHERE trip_id = ${trip.id}::uuid AND status <> 'void'`)[0]?.n ?? 0;

  if (!!b.departsAt !== !!b.arrivesAt) throw new HttpError(400, "Indiquez le départ et l'arrivée ensemble");
  if (b.departsAt && b.arrivesAt) {
    if (sold > 0) throw new HttpError(409, "Des billets sont déjà vendus : les horaires ne peuvent plus changer (annulez le départ si besoin)");
    if (Date.parse(b.departsAt) < Date.now() + 3600_000) throw new HttpError(400, "Le départ doit être dans plus d'une heure");
    if (Date.parse(b.arrivesAt) <= Date.parse(b.departsAt)) throw new HttpError(400, "L'arrivée doit être après le départ");
  }
  if (b.action === "unpublish" && sold > 0) throw new HttpError(409, "Des billets sont déjà vendus : le départ ne peut plus être retiré de la vente (annulez-le)");

  const sql = getSql();
  const stmts: ReturnType<typeof sql>[] = [];
  const status = b.action === "publish" ? "published" : b.action === "unpublish" ? "draft" : trip.status;
  stmts.push(sql`UPDATE transport_trips SET vessel = ${b.vessel ?? trip.vessel}, notes = ${b.notes ?? trip.notes},
      departs_at = COALESCE(${b.departsAt ?? null}::timestamptz, departs_at), arrives_at = COALESCE(${b.arrivesAt ?? null}::timestamptz, arrives_at),
      status = ${status}, updated_at = now() WHERE id = ${trip.id}::uuid`);
  if (b.classes?.length) {
    const rows = await q<{ id: string; sold: number }>`
      SELECT k.id::text AS id, (SELECT count(*)::int FROM transport_tickets x WHERE x.class_id = k.id AND x.status <> 'void') AS sold
      FROM transport_classes k WHERE k.trip_id = ${trip.id}::uuid`;
    for (const c of b.classes) {
      const row = rows.find((r) => r.id === c.id);
      if (!row) throw new HttpError(404, "Classe introuvable");
      if (c.quantity !== undefined && c.quantity < row.sold) throw new HttpError(409, `Capacité inférieure aux ${row.sold} billets déjà vendus`);
      if (c.priceUsdCents !== undefined && row.sold > 0) throw new HttpError(409, "Des billets sont déjà vendus dans cette classe : le prix ne peut plus changer");
      stmts.push(sql`UPDATE transport_classes SET quantity = COALESCE(${c.quantity ?? null}::int, quantity), price_usd_cents = COALESCE(${c.priceUsdCents ?? null}::int, price_usd_cents)
        WHERE id = ${c.id}::uuid AND trip_id = ${trip.id}::uuid`);
    }
  }
  if (b.addClasses?.length || b.removeClassIds?.length) {
    const rows = await q<{ id: string; name: string; sold: number }>`
      SELECT k.id::text AS id, k.name, (SELECT count(*)::int FROM transport_tickets x WHERE x.class_id = k.id) AS sold
      FROM transport_classes k WHERE k.trip_id = ${trip.id}::uuid`;
    const removing = new Set(b.removeClassIds ?? []);
    for (const rid of removing) {
      const row = rows.find((r) => r.id === rid);
      if (!row) throw new HttpError(404, "Classe introuvable");
      if (row.sold > 0) throw new HttpError(409, `La classe « ${row.name} » a déjà eu des billets : elle ne peut plus être supprimée`);
    }
    const kept = rows.filter((r) => !removing.has(r.id));
    const names = [...kept.map((r) => r.name.toLowerCase()), ...(b.addClasses ?? []).map((c) => c.name.toLowerCase())];
    if (new Set(names).size !== names.length) throw new HttpError(400, "Deux classes portent le même nom");
    if (names.length < 1) throw new HttpError(400, "Un départ garde au moins une classe");
    if (names.length > 6) throw new HttpError(400, "6 classes au maximum");
    for (const rid of removing) stmts.push(sql`DELETE FROM transport_classes WHERE id = ${rid}::uuid AND trip_id = ${trip.id}::uuid`);
    (b.addClasses ?? []).forEach((c, i) => stmts.push(sql`INSERT INTO transport_classes (trip_id, name, price_usd_cents, quantity, position)
        VALUES (${trip.id}::uuid, ${c.name}, ${c.priceUsdCents}::int, ${c.quantity}::int, ${kept.length + i}::int)`));
  }
  await sql.transaction(stmts);
  await audit(user.id, "transport.trip.updated", "transport_trip", trip.id, { action: b.action ?? null });
  return json({ ok: true });
});
