import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { audit, rateLimit } from "@/lib/security";
import { assertCompanyAccess } from "@/lib/transport";

// Manifeste passagers d'un départ, à télécharger sur le téléphone de l'agent pour embarquer sans connexion.
// Il contient le nécessaire pour vérifier l'identité à bord (nom, classe, pièce) ; les téléphones restent côté compagnie.
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  await rateLimit(`tr-manifest:${user.id}`, 60, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user));
  const rows = await q<{ code: string; name: string; className: string; idType: string; idNumber: string; boarded: boolean }>`
    SELECT k.code, k.full_name AS name, cl.name AS "className", k.id_type AS "idType", k.id_number AS "idNumber", (k.status = 'boarded') AS boarded
    FROM transport_tickets k JOIN transport_classes cl ON cl.id = k.class_id
    WHERE k.trip_id = ${trip.id}::uuid AND k.status IN ('valid','boarded') ORDER BY k.full_name LIMIT 5000`;
  await audit(user.id, "transport.manifest", "transport_trip", trip.id, { count: rows.length });
  return json({
    trip: { id: trip.id, vessel: trip.vessel, company: trip.company, fromCity: trip.from_city, toCity: trip.to_city, departsAt: trip.departs_at },
    generatedAt: new Date().toISOString(),
    passengers: rows,
  }, 200, { "Cache-Control": "no-store" });
});
