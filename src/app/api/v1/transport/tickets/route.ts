import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { getSettings } from "@/lib/settings";
import { canSelfRefundTrip } from "@/lib/transport-company";

// Mes billets de voyage (portefeuille). Les billets remboursés restent visibles.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const rows = await q`
    SELECT k.code, k.full_name AS "passenger", k.status, k.order_id::text AS "orderId", o.status AS "orderStatus",
           cl.name AS "className", t.mode, t.vessel, c.name AS company, t.from_city AS "fromCity", t.from_place AS "fromPlace",
           t.to_city AS "toCity", t.to_place AS "toPlace", t.departs_at::text AS "departsAt", t.arrives_at::text AS "arrivesAt",
           t.status AS "tripStatus", (t.cancelled_at IS NOT NULL) AS "tripCancelled",
           t.delay_minutes AS "delayMinutes", t.delay_note AS "delayNote"
    FROM transport_tickets k
    JOIN transport_trips t ON t.id = k.trip_id JOIN transport_companies c ON c.id = t.company_id
    JOIN transport_classes cl ON cl.id = k.class_id JOIN transport_orders o ON o.id = k.order_id
    WHERE k.buyer_id = ${user.id} AND (k.status <> 'void' OR o.status = 'refunded')
    ORDER BY t.departs_at, k.created_at`;
  const refundHours = (await getSettings()).refunds.windowHours;
  const tickets = (rows as Record<string, unknown>[]).map((r) => ({
    ...r,
    canRefund: r.orderStatus === "paid" && r.status === "valid" && canSelfRefundTrip(String(r.departsAt), refundHours, String(r.tripStatus), Number(r.delayMinutes)),
  }));
  return json({ tickets, refundHours });
});
