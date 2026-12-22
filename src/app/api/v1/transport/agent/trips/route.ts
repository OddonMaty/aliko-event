import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { isTestPayments } from "@/lib/testmode";

// Départs que l'agent d'embarquement (ou le gestionnaire d'une compagnie) peut contrôler : ceux de ses compagnies,
// partis depuis moins de 12 h ou à venir dans les 3 jours. L'administrateur voit toutes les compagnies.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const admin = hasRole(user);
  const demo = isTestPayments();
  const rows = await q`
    SELECT t.id::text AS id, c.name AS company, t.mode, t.vessel, t.from_city AS "fromCity", t.to_city AS "toCity",
      t.departs_at::text AS "departsAt", t.arrives_at::text AS "arrivesAt",
      (SELECT count(*)::int FROM transport_tickets k WHERE k.trip_id = t.id AND k.status <> 'void') AS sold,
      (SELECT count(*)::int FROM transport_tickets k WHERE k.trip_id = t.id AND k.status = 'boarded') AS boarded
    FROM transport_trips t JOIN transport_companies c ON c.id = t.company_id
    WHERE t.status = 'published' AND (c.is_demo = false OR ${demo}::boolean)
      AND t.departs_at BETWEEN now() - interval '12 hours' AND now() + interval '3 days'
      AND (${admin}::boolean OR EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = ${user.id} AND r.role IN ('transport_company','boarding_agent') AND r.scope_id = t.company_id))
    ORDER BY t.departs_at LIMIT 60`;
  return json({ trips: rows });
});
