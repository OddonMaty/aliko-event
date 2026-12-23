import { z } from "zod";

import { decideHotelBooking } from "@/lib/hotel-manage";
import { handle, json, readJson } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { hasRole, requireApiRole } from "@/lib/roles";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

const schema = z.object({ decision: z.enum(["confirmed", "declined"]), note: z.string().trim().max(500).default("") });

// L'hôtelier (ou l'admin) confirme ou refuse une demande en attente ; le client reçoit un e-mail.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Demande introuvable");
  const user = await requireApiRole("hotelier");
  await rateLimit(`hotel-decide:${user.id}`, 120, 3600);
  const b = schema.parse(await readJson(req));
  await decideHotelBooking({ id: user.id, isAdmin: hasRole(user, "admin") }, id, b.decision, b.note);
  return json({ ok: true });
});
