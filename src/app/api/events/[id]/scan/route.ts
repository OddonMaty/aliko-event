import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, rateLimit } from "@/lib/security";
import { assertOwner, isTicketCode } from "@/lib/ticketing";

const schema = z.object({ code: z.string().trim().max(80) });

// Contrôle d'entrée : valide le billet et le marque « utilisé » (une seule entrée par billet).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`ticket-scan:${user.id}`, 600, 3600);
  const { id } = await ctx.params;
  const ev = await assertOwner(id, user.id, user.role);
  let { code } = schema.parse(await readJson(req));
  code = code.toUpperCase().replace(/^.*\//, "");
  if (!isTicketCode(code)) return json({ result: "invalid", message: "Code illisible" });

  const claimed = await q<{ holder_name: string | null; type: string }>`
    UPDATE tickets k SET status = 'used', used_at = now()
    FROM ticket_types tt
    WHERE k.code = ${code} AND k.event_id = ${ev.id} AND k.status = 'valid' AND tt.id = k.ticket_type_id
    RETURNING k.holder_name, tt.name AS type`;
  if (claimed[0]) return json({ result: "ok", holder: claimed[0].holder_name, type: claimed[0].type });

  const t = await q<{ status: string; used_at: string | null; holder_name: string | null; event_id: string }>`
    SELECT status, used_at::text AS used_at, holder_name, event_id::text AS event_id FROM tickets WHERE code = ${code}`;
  if (!t[0] || t[0].event_id !== ev.id) return json({ result: "invalid", message: "Billet inconnu pour cet événement" });
  if (t[0].status === "used") return json({ result: "used", at: t[0].used_at, holder: t[0].holder_name });
  return json({ result: "invalid", message: "Billet annulé" });
});
