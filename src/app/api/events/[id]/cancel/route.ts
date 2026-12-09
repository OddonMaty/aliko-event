import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { handle, json, readJson } from "@/lib/http";
import { cancelEvent, RefundError } from "@/lib/refunds";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { assertOwner } from "@/lib/ticketing";

const schema = z.object({ reason: z.string().trim().max(300).default("") });

// Annulation par l'organisateur : tous les acheteurs sont remboursés et prévenus.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`event-cancel:${user.id}`, 10, 3600);
  const { id } = await ctx.params;
  const ev = await assertOwner(id, user.id, user.role);
  const { reason } = schema.parse(await readJson(req));
  try {
    const r = await cancelEvent(ev.id, reason, user.id);
    return json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof RefundError) throw new HttpError(400, e.message);
    throw e;
  }
});
