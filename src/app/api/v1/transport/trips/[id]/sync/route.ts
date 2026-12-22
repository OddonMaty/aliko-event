import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, audit, rateLimit } from "@/lib/security";
import { assertCompanyAccess, isTransportCode } from "@/lib/transport";

const schema = z.object({ scans: z.array(z.object({ code: z.string().trim().max(80), at: z.string().max(40) })).min(1).max(500) });

// Resynchronisation des embarquements contrôlés hors connexion (heure réelle du scan, jamais dans le futur).
// Un billet déjà embarqué entre-temps est signalé, sans rien écraser.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-sync:${user.id}`, 120, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user));
  const { scans } = schema.parse(await readJson(req));

  const results: { code: string; result: "ok" | "used" | "invalid" }[] = [];
  for (const s of scans) {
    const code = s.code.toUpperCase().replace(/^.*\//, "");
    if (!isTransportCode(code)) { results.push({ code, result: "invalid" }); continue; }
    const t = Date.parse(s.at);
    const at = new Date(Number.isFinite(t) ? Math.min(t, Date.now()) : Date.now()).toISOString();
    const claimed = await q<{ id: string }>`
      UPDATE transport_tickets SET status = 'boarded', boarded_at = ${at}::timestamptz, boarded_by = ${user.id}
      WHERE code = ${code} AND trip_id = ${trip.id}::uuid AND status = 'valid' RETURNING id`;
    if (claimed[0]) { results.push({ code, result: "ok" }); continue; }
    const known = await q<{ status: string }>`SELECT status FROM transport_tickets WHERE code = ${code} AND trip_id = ${trip.id}::uuid`;
    results.push({ code, result: known[0]?.status === "boarded" ? "used" : "invalid" });
  }
  await audit(user.id, "transport.sync", "transport_trip", trip.id, { scans: scans.length, ok: results.filter((r) => r.result === "ok").length });
  return json({ results });
});
