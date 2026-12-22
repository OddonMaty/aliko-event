import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import type { Currency } from "@/lib/money";
import { settleSaspayTransportOrder } from "@/lib/saspay";
import { HttpError, rateLimit } from "@/lib/security";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Statut d'une commande de voyage, interrogé par l'app après le paiement (relit SaaSpay si le webhook a été perdu).
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  if (!UUID_RE.test(id)) throw new HttpError(404, "Commande introuvable");
  await rateLimit(`tr-poll:${user.id}`, 120, 600);
  const rows = await q<{ id: string; status: string; saspay_session_id: string | null; amount: number; currency: Currency; created_at: string }>`
    SELECT id::text AS id, status, saspay_session_id, amount, currency, created_at::text AS created_at FROM transport_orders WHERE id = ${id} AND buyer_id = ${user.id}`;
  const o = rows[0];
  if (!o) throw new HttpError(404, "Commande introuvable");
  let status = o.status;
  if (status === "pending" && o.saspay_session_id) {
    try { status = await settleSaspayTransportOrder({ id: o.id, saspay_session_id: o.saspay_session_id, amount: o.amount, currency: o.currency, status }); }
    catch (e) { console.error("[v1/transport/orders]", e); }
  }
  if (status === "pending" && Date.now() - new Date(o.created_at).getTime() > 30 * 60_000) {
    await q`UPDATE transport_orders SET status = 'cancelled' WHERE id = ${o.id} AND status = 'pending'`;
    status = "cancelled";
  }
  return json({ status });
});
