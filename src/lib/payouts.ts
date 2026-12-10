import { getSql, q } from "./db";
import { getSettings } from "./settings";

export const OPERATORS: Record<string, string> = { airtel: "Airtel Money", orange: "Orange Money", mpesa: "M-Pesa", banque: "Compte bancaire" };

export interface Balance {
  net: number; // ventes moins commission, tous événements
  available: number; // part des événements terminés depuis le délai de sécurité
  paid: number; // déjà versé
  due: number; // à verser maintenant (disponible - versé, jamais négatif)
  pending: number; // net - disponible : événements pas encore terminés
}

export interface OrganizerBalance extends Balance { id: string; name: string; email: string }

/** Le reversement n'a lieu qu'après l'événement (+ délai), pour couvrir annulations et litiges. */
export async function payoutDelayDays(): Promise<number> {
  return (await getSettings()).payouts.delayDays;
}

const toBalance = (net: number, available: number, paid: number): Balance => ({
  net, available, paid, due: Math.max(0, available - paid), pending: Math.max(0, net - available),
});

export async function organizerBalance(userId: string): Promise<Balance> {
  const delay = await payoutDelayDays();
  const r = await q<{ net: number; available: number; paid: number }>`
    SELECT COALESCE(sum(o.total_usd_cents - o.commission_usd_cents), 0)::int AS net,
           COALESCE(sum(o.total_usd_cents - o.commission_usd_cents) FILTER (WHERE e.starts_at < now() - make_interval(days => ${delay}::int)), 0)::int AS available,
           (SELECT COALESCE(sum(amount_usd_cents), 0)::int FROM payouts WHERE organizer_id = ${userId}) AS paid
    FROM ticket_orders o JOIN events e ON e.id = o.event_id
    WHERE e.organizer_id = ${userId} AND o.status = 'paid'`;
  return toBalance(r[0]?.net ?? 0, r[0]?.available ?? 0, r[0]?.paid ?? 0);
}

/** Tous les organisateurs qui ont des ventes, avec leur solde. */
export async function allBalances(): Promise<OrganizerBalance[]> {
  const delay = await payoutDelayDays();
  const rows = await q<{ id: string; name: string; email: string; net: number; available: number; paid: number }>`
    SELECT u.id::text AS id, u.name, u.email,
           COALESCE(sum(o.total_usd_cents - o.commission_usd_cents), 0)::int AS net,
           COALESCE(sum(o.total_usd_cents - o.commission_usd_cents) FILTER (WHERE e.starts_at < now() - make_interval(days => ${delay}::int)), 0)::int AS available,
           (SELECT COALESCE(sum(amount_usd_cents), 0)::int FROM payouts p WHERE p.organizer_id = u.id) AS paid
    FROM users u JOIN events e ON e.organizer_id = u.id JOIN ticket_orders o ON o.event_id = e.id AND o.status = 'paid'
    GROUP BY u.id ORDER BY u.name`;
  return rows.map((r) => ({ id: r.id, name: r.name, email: r.email, ...toBalance(r.net, r.available, r.paid) }));
}

/**
 * Enregistre un versement de façon atomique : verrou par organisateur + contrôle du solde dans la même transaction,
 * pour qu'un double clic ou deux administrateurs ne puissent pas verser deux fois la même somme.
 */
export async function insertPayout(p: { organizerId: string; amount: number; operator: string | null; destination: string | null; reference: string | null; note: string | null; createdBy: string }): Promise<boolean> {
  const delay = await payoutDelayDays();
  const sql = getSql();
  const res = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext(${p.organizerId}::text))`,
    sql`INSERT INTO payouts (organizer_id, amount_usd_cents, operator, destination, reference, note, created_by)
        SELECT ${p.organizerId}::uuid, ${p.amount}::int, ${p.operator}::text, ${p.destination}::text, ${p.reference}::text, ${p.note}::text, ${p.createdBy}::uuid
        WHERE (SELECT COALESCE(sum(o.total_usd_cents - o.commission_usd_cents), 0) FROM ticket_orders o JOIN events e ON e.id = o.event_id
               WHERE e.organizer_id = ${p.organizerId}::uuid AND o.status = 'paid' AND e.starts_at < now() - make_interval(days => ${delay}::int))
            - (SELECT COALESCE(sum(amount_usd_cents), 0) FROM payouts WHERE organizer_id = ${p.organizerId}::uuid) >= ${p.amount}::int
        RETURNING id`,
  ]);
  return Array.isArray(res[1]) && res[1].length > 0;
}
