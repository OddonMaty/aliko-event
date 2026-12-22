import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { isTestPayments } from "@/lib/testmode";
import { markTransportOrderPaid } from "@/lib/transport";

const schema = z.object({ outcome: z.enum(["success", "failure"]) });

// Paiement simulé d'une commande de voyage (mode test uniquement).
export const POST = handle(async (req, ctx) => {
  if (!isTestPayments()) throw new HttpError(404, "Introuvable");
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`transport-pay:${user.id}`, 40, 3600);
  const { id } = (await ctx.params) as { id: string };
  const { outcome } = schema.parse(await readJson(req));
  const rows = await q<{ id: string }>`SELECT id::text AS id FROM transport_orders WHERE id = ${id}::uuid AND buyer_id = ${user.id} AND status = 'pending'`;
  if (!rows[0]) throw new HttpError(404, "Commande introuvable ou déjà traitée");
  if (outcome === "success") await markTransportOrderPaid(id, "TEST");
  else await q`UPDATE transport_orders SET status = 'failed' WHERE id = ${id}::uuid AND status = 'pending'`;
  return json({ ok: true });
});
