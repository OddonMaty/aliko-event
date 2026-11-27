import { cookies } from "next/headers";

import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { isLang, LANG_COOKIE } from "@/lib/i18n";
import { assertSameOrigin } from "@/lib/security";

/** Change la langue de la plateforme (cookie), et la retient sur le compte si la personne est connectée. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const body = (await req.json().catch(() => null)) as { lang?: unknown } | null;
  if (!body || !isLang(body.lang)) return json({ error: "lang" }, 400);
  (await cookies()).set(LANG_COOKIE, body.lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  const user = await getCurrentUser().catch(() => null);
  if (user) await q`UPDATE users SET lang = ${body.lang} WHERE id = ${user.id}`.catch(() => null);
  return json({ ok: true });
});
