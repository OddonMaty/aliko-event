import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { q } from "./db";
import { HttpError } from "./security";
import { getT } from "./i18n-server";
import type { Role } from "./roles";

const COOKIE = "aliko_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

function secretKey() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 24) throw new Error("SESSION_SECRET manquant ou trop court (24 caractères minimum)");
  return new TextEncoder().encode(s);
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
  lang: "fr" | "en" | "sw";
  /** Rôles supplémentaires (organisateur, hôtelier, compagnie, agent, admin) — table user_roles. */
  roles: Role[];
}

/** Jeton signé : session complète (30 j) ou jeton de passage à usage court (« handoff », 2 min). */
export async function issueToken(userId: string, purpose?: "handoff"): Promise<string> {
  return new SignJWT(purpose ? { purpose } : {})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(purpose ? "120s" : `${MAX_AGE}s`)
    .sign(secretKey());
}

/** Vérifie un jeton de passage et renvoie l'identifiant de l'utilisateur. */
export async function verifyHandoff(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return payload.purpose === "handoff" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function createSession(userId: string) {
  const token = await issueToken(userId);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  // L'app mobile envoie « Authorization: Bearer <jeton> » ; le site utilise le cookie.
  const auth = (await headers()).get("authorization");
  const bearer = auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : undefined;
  const token = bearer || jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || payload.purpose) return null;
    const rows = await q<SessionUser>`
      SELECT u.id, u.email, u.name, u.role, u.lang,
             COALESCE((SELECT array_agg(DISTINCT r.role) FROM user_roles r WHERE r.user_id = u.id), ARRAY[]::text[]) AS roles
      FROM users u WHERE u.id = ${payload.sub} AND u.disabled_at IS NULL`;
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

/** Pour les pages : redirige vers la connexion si non connecté. */
export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return user;
}

/** Pour les routes API : lève une 401 si non connecté. */
export async function requireApiUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const t = await getT();
    throw new HttpError(401, t("Connexion requise", "Sign-in required"));
  }
  return user;
}

/** N'autorise que des chemins internes (évite les redirections ouvertes). */
export function safeNext(next: string | null | undefined, fallback = "/tableau-de-bord"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
