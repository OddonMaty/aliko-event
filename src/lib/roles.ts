import { q } from "./db";
import { getT } from "./i18n-server";
import { audit, HttpError } from "./security";
import { requireApiUser, type SessionUser } from "./auth";

/** Rôles d'un compte (v3 Super-App). Tout compte est « utilisateur » ; les rôles ci-dessous s'y ajoutent. */
export const ROLES = ["organizer", "hotelier", "transport_company", "boarding_agent", "admin"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** L'admin a tous les droits ; sinon il faut l'un des rôles demandés. */
export function hasRole(user: Pick<SessionUser, "role" | "roles">, ...wanted: Role[]): boolean {
  if (user.role === "admin" || user.roles.includes("admin")) return true;
  return wanted.some((r) => user.roles.includes(r));
}

/** Pour les routes API : 401 si non connecté, 403 si le rôle manque. */
export async function requireApiRole(...wanted: Role[]): Promise<SessionUser> {
  const user = await requireApiUser();
  if (!hasRole(user, ...wanted)) {
    const t = await getT();
    throw new HttpError(403, t("Accès refusé", "Access denied"));
  }
  return user;
}

/** Donne un rôle (idempotent). L'attribution du rôle admin passe uniquement par l'administration. */
export async function grantRole(userId: string, role: Role, grantedBy: string | null, scopeId: string | null = null): Promise<void> {
  await q`
    INSERT INTO user_roles (user_id, role, scope_id, granted_by)
    VALUES (${userId}, ${role}, ${scopeId}, ${grantedBy})
    ON CONFLICT DO NOTHING`;
  await audit(grantedBy, "role.granted", "user", userId, { role, scopeId });
}

export async function revokeRole(userId: string, role: Role, revokedBy: string | null, scopeId: string | null = null): Promise<void> {
  await q`
    DELETE FROM user_roles
    WHERE user_id = ${userId} AND role = ${role}
      AND COALESCE(scope_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(${scopeId}::uuid, '00000000-0000-0000-0000-000000000000'::uuid)`;
  await audit(revokedBy, "role.revoked", "user", userId, { role, scopeId });
}
