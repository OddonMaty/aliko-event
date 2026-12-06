import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { isTestPayments } from "@/lib/testmode";
import { markTicketOrderPaid } from "@/lib/ticketing";

const schema = z.object({ orderId: z.string().uuid(), outcome: z.enum(["success", "failure"]) });

// Paiement simulé des billets (mode test uniquement).
export const POST = handle(async (req) => {
  if (!isTestPayments()) throw new HttpError(404, "Introuvable");
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`ticket-pay:${user.id}`, 40, 3600);
  const { orderId, outcome } = schema.parse(await readJson(req));
  const rows = await q<{ id: string }>`SELECT id::text AS id FROM ticket_orders WHERE id = ${orderId} AND buyer_id = ${user.id} AND status = 'pending'`;
  if (!rows[0]) throw new HttpError(404, "Commande introuvable ou déjà traitée");
  if (outcome === "success") await markTicketOrderPaid(orderId, "TEST");
  else await q`UPDATE ticket_orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
  return json({ ok: true });
});
