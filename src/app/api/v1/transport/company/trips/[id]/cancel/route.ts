import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, rateLimit } from "@/lib/security";
import { assertCompanyAccess } from "@/lib/transport";
import { cancelTrip } from "@/lib/transport-company";

const schema = z.object({ reason: z.string().trim().max(300).default("") });

// Annule un départ : toutes les commandes payées sont remboursées et les acheteurs prévenus.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-cancel:${user.id}`, 20, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user), "manager");
  const { reason } = schema.parse(await readJson(req));
  const r = await cancelTrip(trip.id, reason, user.id);
  return json({ ok: true, refundedOrders: r.orders, refundedUsdCents: r.cents });
});
