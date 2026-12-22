import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { hasRole } from "@/lib/roles";
import { assertSameOrigin, rateLimit } from "@/lib/security";
import { assertCompanyAccess, isTransportCode } from "@/lib/transport";

const schema = z.object({ code: z.string().trim().max(80) });

// Embarquement : valide le billet et le marque « embarqué » (une seule fois par billet).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-scan:${user.id}`, 900, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await assertCompanyAccess(id, user.id, hasRole(user));
  const code = schema.parse(await readJson(req)).code.toUpperCase().replace(/^.*\//, "");
  if (!isTransportCode(code)) return json({ result: "invalid", message: "Code illisible" });
  if (trip.status === "cancelled") return json({ result: "invalid", message: "Départ annulé" });

  const claimed = await q<{ full_name: string; cls: string }>`
    UPDATE transport_tickets k SET status = 'boarded', boarded_at = now(), boarded_by = ${user.id}
    FROM transport_classes cl
    WHERE k.code = ${code} AND k.trip_id = ${trip.id}::uuid AND k.status = 'valid' AND cl.id = k.class_id
    RETURNING k.full_name, cl.name AS cls`;
  if (claimed[0]) return json({ result: "ok", passenger: claimed[0].full_name, className: claimed[0].cls });

  const t = await q<{ status: string; boarded_at: string | null; full_name: string; trip_id: string }>`
    SELECT status, boarded_at::text AS boarded_at, full_name, trip_id::text AS trip_id FROM transport_tickets WHERE code = ${code}`;
  if (!t[0] || t[0].trip_id !== trip.id) return json({ result: "invalid", message: "Billet inconnu pour ce départ" });
  if (t[0].status === "boarded") return json({ result: "used", at: t[0].boarded_at, passenger: t[0].full_name });
  return json({ result: "invalid", message: "Billet annulé" });
});
