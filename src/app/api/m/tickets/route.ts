import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { canSelfRefund } from "@/lib/refunds";
import { getSettings } from "@/lib/settings";

// Mes billets (app mobile) : le QR s'obtient via /api/tickets/{code}/qr avec le jeton.
// Les billets remboursés restent visibles (marqués « refunded ») ; canRefund = la commande peut encore être annulée.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const hours = (await getSettings()).refunds.windowHours;
  const rows = await q<{ code: string; holder: string | null; status: string; type: string; title: string; venue: string; city: string; startsAt: string; slug: string; orderId: string; orderStatus: string; eventStatus: string; eventCancelled: boolean; total: number; usedInOrder: number; policy: string | null }>`
    SELECT k.code, k.holder_name AS "holder", k.status, tt.name AS "type", e.title, e.venue, e.city, e.starts_at::text AS "startsAt", e.slug,
           o.id::text AS "orderId", o.status AS "orderStatus", e.status AS "eventStatus", (e.cancelled_at IS NOT NULL) AS "eventCancelled", o.total_usd_cents AS total, e.details->>'refund' AS policy,
           (SELECT count(*)::int FROM tickets x WHERE x.order_id = o.id AND x.status = 'used') AS "usedInOrder"
    FROM tickets k JOIN events e ON e.id = k.event_id JOIN ticket_types tt ON tt.id = k.ticket_type_id JOIN ticket_orders o ON o.id = k.order_id
    WHERE k.buyer_id = ${user.id} AND (k.status <> 'void' OR o.status = 'refunded') ORDER BY e.starts_at, k.created_at`;
  const tickets = rows.map((r) => ({
    code: r.code, holder: r.holder, type: r.type, title: r.title, venue: r.venue, city: r.city, startsAt: r.startsAt, slug: r.slug,
    status: r.orderStatus === "refunded" ? "refunded" : r.status,
    orderId: r.orderId, total: r.total, eventCancelled: r.eventCancelled,
    canRefund: r.orderStatus === "paid" && r.usedInOrder === 0 && r.policy !== "none" && canSelfRefund(r.startsAt, hours, r.eventStatus),
    refundable: r.policy !== "none",
  }));
  return json({ tickets, refundHours: hours });
});
