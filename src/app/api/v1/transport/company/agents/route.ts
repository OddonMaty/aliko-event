import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { grantRole, hasRole, revokeRole } from "@/lib/roles";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { assertManagesCompany } from "@/lib/transport-company";

// Agents d'embarquement d'une compagnie : le gestionnaire les ajoute (par l'e-mail de leur compte Aliko) ou les retire.
// Les gestionnaires de compagnie, eux, sont nommés par l'administration.
export const GET = handle(async (req) => {
  const user = await requireApiUser();
  const companyId = new URL(req.url).searchParams.get("companyId") ?? "";
  if (!z.string().uuid().safeParse(companyId).success) throw new HttpError(400, "Compagnie manquante");
  await assertManagesCompany(companyId, user.id, hasRole(user));
  const rows = await q`
    SELECT u.id::text AS "userId", u.name, u.email, r.role FROM user_roles r JOIN users u ON u.id = r.user_id
    WHERE r.scope_id = ${companyId}::uuid AND r.role IN ('transport_company','boarding_agent') ORDER BY r.role, u.name`;
  return json({ members: rows });
});

const addSchema = z.object({ companyId: z.string().uuid(), email: z.string().trim().toLowerCase().email().max(200) });

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`tr-agents:${user.id}`, 60, 3600);
  const b = addSchema.parse(await readJson(req));
  await assertManagesCompany(b.companyId, user.id, hasRole(user));
  const u = (await q<{ id: string; name: string }>`SELECT id::text AS id, name FROM users WHERE lower(email) = ${b.email} AND disabled_at IS NULL`)[0];
  if (!u) throw new HttpError(404, "Aucun compte Aliko Event avec cet e-mail : la personne doit d'abord s'inscrire dans l'app");
  await grantRole(u.id, "boarding_agent", user.id, b.companyId);
  return json({ ok: true, name: u.name });
});

const delSchema = z.object({ companyId: z.string().uuid(), userId: z.string().uuid() });

export const DELETE = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const b = delSchema.parse(await readJson(req));
  await assertManagesCompany(b.companyId, user.id, hasRole(user));
  await revokeRole(b.userId, "boarding_agent", user.id, b.companyId);
  return json({ ok: true });
});
