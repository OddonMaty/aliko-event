import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { isLang } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";

function view(u: { id: string; email: string; name: string; lang: string; roles: string[] }) {
  return { user: { id: u.id, email: u.email, name: u.name, lang: u.lang, roles: u.roles } };
}

export const GET = handle(async () => {
  const u = await requireApiUser();
  const v = await q<{ verified: boolean }>`SELECT (email_verified_at IS NOT NULL) AS verified FROM users WHERE id = ${u.id}`;
  const out = view(u);
  return json({ user: { ...out.user, verified: v[0]?.verified ?? false } });
});

/** Met à jour la langue et/ou le nom du compte (l'app et le site partagent la même langue de compte). */
export const PATCH = handle(async (req) => {
  const u = await requireApiUser();
  const t = await getT();
  const body = z
    .object({
      lang: z.string().refine(isLang, t("Langue invalide", "Invalid language")).optional(),
      name: z.string().trim().min(2, t("Nom trop court", "Name too short")).max(80).optional(),
    })
    .parse(await readJson(req));
  if (body.lang) await q`UPDATE users SET lang = ${body.lang} WHERE id = ${u.id}`;
  if (body.name) await q`UPDATE users SET name = ${body.name} WHERE id = ${u.id}`;
  return json(view({ ...u, lang: body.lang ?? u.lang, name: body.name ?? u.name }));
});
