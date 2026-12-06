import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";

// Mes billets payés (app mobile) : le QR s'obtient via /api/tickets/{code}/qr avec le jeton.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const rows = await q`
    SELECT k.code, k.holder_name AS "holder", k.status, tt.name AS "type", e.title, e.venue, e.city, e.starts_at::text AS "startsAt", e.slug
    FROM tickets k JOIN events e ON e.id = k.event_id JOIN ticket_types tt ON tt.id = k.ticket_type_id
    WHERE k.buyer_id = ${user.id} AND k.status <> 'void' ORDER BY e.starts_at, k.created_at`;
  return json({ tickets: rows });
});
