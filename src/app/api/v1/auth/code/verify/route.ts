import { z } from "zod";

import { issueToken } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { audit, clientIp, HttpError, rateLimit, safeEqual } from "@/lib/security";
import { codeHash } from "@/lib/tokens";

/** Connexion par code reçu par e-mail (app) : même contrôle que le site (6 chiffres, 5 essais, 10 min), renvoie un jeton. */
export const POST = handle(async (req) => {
  const ip = clientIp(req);
  const t = await getT();
  const body = z
    .object({
      email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160),
      code: z.string().trim().regex(/^\d{6}$/, t("Le code a 6 chiffres", "The code has 6 digits")),
    })
    .parse(await readJson(req));
  const BAD = t("Code incorrect ou expiré. Demandez-en un nouveau.", "Incorrect or expired code. Please request a new one.");
  await rateLimit(`codev-ip:${ip}`, 30, 900);
  await rateLimit(`codev-email:${body.email}`, 10, 900);

  const rows = await q<{ code_hash: string }>`
    UPDATE login_codes SET attempts = attempts + 1
    WHERE email = ${body.email} AND expires_at > now() AND attempts < 5
    RETURNING code_hash`;
  const row = rows[0];
  if (!row || !safeEqual(row.code_hash, codeHash(body.email, body.code))) throw new HttpError(401, BAD);

  await q`DELETE FROM login_codes WHERE email = ${body.email}`;
  const users = await q<{ id: string; email: string; name: string; lang: string; roles: string[] }>`
    SELECT u.id, u.email, u.name, u.lang,
           COALESCE((SELECT array_agg(DISTINCT r.role) FROM user_roles r WHERE r.user_id = u.id), ARRAY[]::text[]) AS roles
    FROM users u WHERE lower(u.email) = ${body.email} AND u.disabled_at IS NULL`;
  const user = users[0];
  if (!user) throw new HttpError(401, BAD);

  await q`UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()) WHERE id = ${user.id}`;
  await audit(user.id, "user.login_code", "user", user.id, { via: "app" });
  return json({ token: await issueToken(user.id), user: { id: user.id, email: user.email, name: user.name, lang: user.lang, roles: user.roles } });
});
