import { requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { assertSameOrigin, rateLimit } from "@/lib/security";
import { buyerRefundTransport } from "@/lib/transport-company";

// L'acheteur annule sa commande de voyage (avant la date limite, tant que personne n'est embarqué).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-refund:${user.id}`, 20, 3600);
  const { id } = (await ctx.params) as { id: string };
  await buyerRefundTransport(id, user.id);
  return json({ ok: true });
});
