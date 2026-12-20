import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";

// Événements de l'organisateur connecté, avec ses chiffres : billets vendus, entrés, ventes et commission.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const rows = await q<{ id: string; slug: string; title: string; status: string; startsAt: string; coverUrl: string | null; kind: string; cancelled: boolean; sold: number; used: number; gross: number; commission: number }>`
    SELECT e.id::text AS id, e.slug, e.title, e.status, e.starts_at::text AS "startsAt", e.cover_url AS "coverUrl", e.kind, (e.cancelled_at IS NOT NULL) AS cancelled,
      (SELECT count(*)::int FROM tickets k WHERE k.event_id = e.id AND k.status <> 'void') AS sold,
      (SELECT count(*)::int FROM tickets k WHERE k.event_id = e.id AND k.status = 'used') AS used,
      COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS gross,
      COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders o WHERE o.event_id = e.id AND o.status = 'paid'), 0)::int AS commission
    FROM events e WHERE e.organizer_id = ${user.id} ORDER BY e.starts_at DESC LIMIT 100`;
  return json({ events: rows });
});
