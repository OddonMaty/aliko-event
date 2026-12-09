import { requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { buyerRefund, RefundError } from "@/lib/refunds";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { UUID_RE } from "@/lib/ticketing";

// L'acheteur annule sa commande de billets (avant la date limite fixée par l'admin).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`ticket-refund:${user.id}`, 20, 3600);
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) throw new HttpError(404, "Commande introuvable");
  try {
    await buyerRefund(id, user.id);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof RefundError) throw new HttpError(400, e.message);
    throw e;
  }
});
