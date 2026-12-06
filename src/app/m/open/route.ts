import { NextResponse } from "next/server";

import { createSession, safeNext, verifyHandoff } from "@/lib/auth";
import { q } from "@/lib/db";

// Ouvre le site dans l'app mobile : échange le jeton court contre une session par cookie.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const userId = await verifyHandoff(url.searchParams.get("t") ?? "");
  const base = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  if (!userId) return NextResponse.redirect(new URL("/connexion", base));
  const ok = await q<{ id: string }>`SELECT id FROM users WHERE id = ${userId} AND disabled_at IS NULL`;
  if (!ok[0]) return NextResponse.redirect(new URL("/connexion", base));
  await createSession(userId);
  const res = NextResponse.redirect(new URL(safeNext(url.searchParams.get("next")), base));
  // Marque la WebView de l'app : le site masque alors sa propre navigation.
  res.cookies.set("aliko_app", "1", { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
