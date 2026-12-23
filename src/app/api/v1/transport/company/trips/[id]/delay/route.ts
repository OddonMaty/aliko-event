import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, rateLimit } from "@/lib/security";
import { assertCompanyAccess } from "@/lib/transport";
import { announceDelay } from "@/lib/transport-company";

const schema = z.object({ minutes: z.number().int().min(0).max(1440), note: z.string().trim().max(200).default("") });

// Annonce un retard (minutes > 0) ou le lève (0) : affiché dans la recherche et Mes Pass, voyageurs prévenus par e-mail.
// À partir de 2 h de retard, les acheteurs peuvent annuler et être remboursés jusqu'à l'heure de départ réelle.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-delay:${user.id}`, 30, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user), "manager");
  const b = schema.parse(await readJson(req));
  const r = await announceDelay(trip.id, b.minutes, b.note, user.id);
  return json({ ok: true, notified: r.notified });
});
