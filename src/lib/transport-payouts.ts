import { getSql, q } from "./db";
import { payoutDelayDays } from "./payouts";

// Versements aux compagnies de transport : même logique que pour les organisateurs. Le solde d'une compagnie = ventes payées
// moins la commission d'Aliko ; il devient « disponible » quelques jours après le départ (délai de sécurité des réglages) ; les
// versements consignés par l'administration s'en déduisent. L'argent lui-même est viré hors de l'app.
export interface CompanyBalance { id: string; name: string; net: number; available: number; paid: number; due: number; pending: number }

export async function companyBalances(companyIds?: string[]): Promise<CompanyBalance[]> {
  const delay = await payoutDelayDays();
  const only = companyIds ?? null;
  const rows = await q<{ id: string; name: string; net: number; available: number; paid: number }>`
    SELECT c.id::text AS id, c.name,
      COALESCE((SELECT sum(o.total_usd_cents - o.commission_usd_cents) FROM transport_orders o JOIN transport_trips t ON t.id = o.trip_id
                WHERE t.company_id = c.id AND o.status = 'paid'), 0)::int AS net,
      COALESCE((SELECT sum(o.total_usd_cents - o.commission_usd_cents) FROM transport_orders o JOIN transport_trips t ON t.id = o.trip_id
                WHERE t.company_id = c.id AND o.status = 'paid'
                  AND t.departs_at + make_interval(mins => t.delay_minutes) < now() - make_interval(days => ${delay}::int)), 0)::int AS available,
      COALESCE((SELECT sum(amount_usd_cents) FROM transport_payouts p WHERE p.company_id = c.id), 0)::int AS paid
    FROM transport_companies c WHERE c.active AND (${only}::uuid[] IS NULL OR c.id = ANY(${only}::uuid[])) ORDER BY c.name`;
  return rows.map((r) => ({ ...r, due: Math.max(0, r.available - r.paid), pending: Math.max(0, r.net - r.available) }));
}

/** Enregistre un versement de façon atomique (verrou par compagnie + contrôle du solde disponible). */
export async function insertTransportPayout(p: { companyId: string; amount: number; reference: string | null; note: string | null; createdBy: string }): Promise<boolean> {
  const delay = await payoutDelayDays();
  const sql = getSql();
  const res = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext(${p.companyId}::text))`,
    sql`INSERT INTO transport_payouts (company_id, amount_usd_cents, reference, note, created_by)
        SELECT ${p.companyId}::uuid, ${p.amount}::int, ${p.reference}::text, ${p.note}::text, ${p.createdBy}::uuid
        WHERE (SELECT COALESCE(sum(o.total_usd_cents - o.commission_usd_cents), 0) FROM transport_orders o JOIN transport_trips t ON t.id = o.trip_id
               WHERE t.company_id = ${p.companyId}::uuid AND o.status = 'paid'
                 AND t.departs_at + make_interval(mins => t.delay_minutes) < now() - make_interval(days => ${delay}::int))
            - (SELECT COALESCE(sum(amount_usd_cents), 0) FROM transport_payouts WHERE company_id = ${p.companyId}::uuid) >= ${p.amount}::int
        RETURNING id`,
  ]);
  return Array.isArray(res[1]) && res[1].length > 0;
}
