import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, audit, rateLimit } from "@/lib/security";
import { assertOwner, isTicketCode } from "@/lib/ticketing";

const schema = z.object({ scans: z.array(z.object({ code: z.string().trim().max(80), at: z.string().max(40) })).min(1).max(500) });

// Resynchronisation des entrées contrôlées hors connexion. Chaque entrée garde l'heure réelle du scan
// (jamais dans le futur). Un billet déjà utilisé entre-temps est signalé, sans rien écraser.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tk-sync:${user.id}`, 120, 3600);
  const { id } = (await ctx.params) as { id: string };
  const ev = await assertOwner(id, user.id, user.role);
  const { scans } = schema.parse(await readJson(req));

  const results: { code: string; result: "ok" | "used" | "invalid" }[] = [];
  for (const s of scans) {
    const code = s.code.toUpperCase().replace(/^.*\//, "");
    if (!isTicketCode(code)) { results.push({ code, result: "invalid" }); continue; }
    const t = Date.parse(s.at);
    const at = new Date(Number.isFinite(t) ? Math.min(t, Date.now()) : Date.now()).toISOString();
    const claimed = await q<{ id: string }>`
      UPDATE tickets SET status = 'used', used_at = ${at}::timestamptz
      WHERE code = ${code} AND event_id = ${ev.id} AND status = 'valid' RETURNING id`;
    if (claimed[0]) { results.push({ code, result: "ok" }); continue; }
    const known = await q<{ status: string }>`SELECT status FROM tickets WHERE code = ${code} AND event_id = ${ev.id}`;
    results.push({ code, result: known[0]?.status === "used" ? "used" : "invalid" });
  }
  await audit(user.id, "tickets.sync", "event", ev.id, { scans: scans.length, ok: results.filter((r) => r.result === "ok").length });
  return json({ results });
});
