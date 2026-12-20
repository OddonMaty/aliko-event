import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import type { Currency } from "@/lib/money";
import { settleSaspayTicketOrder } from "@/lib/saspay";
import { HttpError, rateLimit } from "@/lib/security";
import { UUID_RE } from "@/lib/ticketing";

// Statut d'une commande de billets, interrogé par l'app après le paiement (relit SaaSpay si le webhook a été perdu).
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  if (!UUID_RE.test(id)) throw new HttpError(404, "Commande introuvable");
  await rateLimit(`tk-poll:${user.id}`, 120, 600);
  const rows = await q<{ id: string; status: string; saspay_session_id: string | null; amount: number; currency: Currency; created_at: string }>`
    SELECT id::text AS id, status, saspay_session_id, amount, currency, created_at FROM ticket_orders WHERE id = ${id} AND buyer_id = ${user.id}`;
  const o = rows[0];
  if (!o) throw new HttpError(404, "Commande introuvable");

  let status = o.status;
  if (status === "pending" && o.saspay_session_id) {
    try {
      status = await settleSaspayTicketOrder({ id: o.id, saspay_session_id: o.saspay_session_id, amount: o.amount, currency: o.currency, status });
    } catch (e) {
      console.error("[v1/ticket-orders]", e);
    }
  }
  // Abandon : au-delà de 30 minutes sans confirmation, on clôture la tentative.
  if (status === "pending" && Date.now() - new Date(o.created_at).getTime() > 30 * 60_000) {
    await q`UPDATE ticket_orders SET status = 'cancelled' WHERE id = ${o.id} AND status = 'pending'`;
    status = "cancelled";
  }
  return json({ status });
});
