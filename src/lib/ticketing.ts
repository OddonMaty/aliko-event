import { randomBytes } from "node:crypto";

import { getSql, q } from "./db";
import { audit, HttpError } from "./security";

/** Commission d'Aliko Event : 1 % du prix des billets, retenue sur la part de l'organisateur. */
export const COMMISSION_PERCENT = 1;
export const HOLD_MINUTES = 15;
export const MAX_PER_ORDER = 10;

export const commissionCents = (totalUsdCents: number) => Math.round((totalUsdCents * COMMISSION_PERCENT) / 100);

export const newTicketCode = () => `AT-${randomBytes(9).toString("hex").toUpperCase()}`;
export const isTicketCode = (s: string) => /^AT-[0-9A-F]{18}$/.test(s);

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EventRow {
  id: string; organizer_id: string; slug: string; title: string; description: string; kind: string;
  venue: string; city: string; starts_at: string; cover_url: string | null; nominative: boolean;
  status: "draft" | "published" | "cancelled";
}

export interface TypeAvail {
  id: string; name: string; price_usd_cents: number; quantity: number; sold: number; held: number; left: number;
}

/** Cherche un événement par identifiant ou par slug. */
export async function findEvent(idOrSlug: string): Promise<EventRow | null> {
  const rows = UUID_RE.test(idOrSlug)
    ? await q<EventRow>`SELECT id, organizer_id, slug, title, description, kind, venue, city, starts_at::text AS starts_at, cover_url, nominative, status FROM events WHERE id = ${idOrSlug}`
    : await q<EventRow>`SELECT id, organizer_id, slug, title, description, kind, venue, city, starts_at::text AS starts_at, cover_url, nominative, status FROM events WHERE slug = ${idOrSlug}`;
  return rows[0] ?? null;
}

/** Types de billets avec les places restantes (vendues + réservées par un paiement en cours). */
export async function ticketTypes(eventId: string): Promise<TypeAvail[]> {
  const rows = await q<Omit<TypeAvail, "left">>`
    SELECT tt.id::text AS id, tt.name, tt.price_usd_cents, tt.quantity,
      (SELECT count(*)::int FROM tickets k WHERE k.ticket_type_id = tt.id AND k.status <> 'void') AS sold,
      (SELECT COALESCE(sum((i->>'qty')::int), 0)::int FROM ticket_orders o, jsonb_array_elements(o.items) i
        WHERE o.event_id = tt.event_id AND o.status = 'pending' AND o.created_at > now() - interval '15 minutes' AND i->>'typeId' = tt.id::text) AS held
    FROM ticket_types tt WHERE tt.event_id = ${eventId} ORDER BY tt.position, tt.created_at`;
  return rows.map((r) => ({ ...r, left: Math.max(0, r.quantity - r.sold - r.held) }));
}

/** Passe la commande en « payée » et émet les billets (une seule fois). */
export async function markTicketOrderPaid(orderId: string, providerRef = "TEST") {
  const sql = getSql();
  const upd = await q<{ id: string; event_id: string; buyer_id: string; items: { typeId: string; qty: number }[]; holders: string[] }>`
    UPDATE ticket_orders SET status = 'paid', paid_at = now()
    WHERE id = ${orderId} AND status IN ('pending','failed') RETURNING id, event_id, buyer_id, items, holders`;
  const o = upd[0];
  if (!o) return false;
  const stmts: ReturnType<typeof sql>[] = [];
  let n = 0;
  for (const it of o.items) {
    for (let k = 0; k < it.qty; k++) {
      const holder = (o.holders?.[n] ?? "").trim() || null;
      n++;
      stmts.push(sql`INSERT INTO tickets (order_id, event_id, ticket_type_id, buyer_id, code, holder_name)
                     VALUES (${o.id}, ${o.event_id}, ${it.typeId}, ${o.buyer_id}, ${newTicketCode()}, ${holder})`);
    }
  }
  if (stmts.length) await sql.transaction(stmts);
  await audit("system", "ticket_order.paid", "ticket_order", orderId, { provider: providerRef, tickets: n });
  return true;
}

export async function assertOwner(eventId: string, userId: string, role?: string) {
  const ev = await findEvent(eventId);
  if (!ev || (ev.organizer_id !== userId && role !== "admin")) throw new HttpError(404, "Événement introuvable");
  return ev;
}
