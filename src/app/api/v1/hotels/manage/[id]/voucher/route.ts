import { z } from "zod";

import { voucherCheck } from "@/lib/hotel-manage";
import { handle, json, readJson } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { hasRole, requireApiRole } from "@/lib/roles";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

const schema = z.object({ reference: z.string().trim().min(6).max(40), confirm: z.boolean().default(false) });

// Vérifie un bon de réservation (référence lue sur le QR du client) ; avec confirm, enregistre l'arrivée.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Hôtel introuvable");
  const user = await requireApiRole("hotelier");
  await rateLimit(`hotel-voucher:${user.id}`, 300, 3600);
  const b = schema.parse(await readJson(req));
  return json({ voucher: await voucherCheck({ id: user.id, isAdmin: hasRole(user, "admin") }, id, b.reference, b.confirm) });
});
