import bcrypt from "bcryptjs";
import { z } from "zod";

import { issueToken } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { emailConfigured } from "@/lib/email";
import { sendVerificationCode } from "@/lib/otp";
import { clientIp, HttpError, rateLimit } from "@/lib/security";

const DUMMY_HASH = bcrypt.hashSync("aliko-dummy-password", 11);

// Connexion de l'app mobile : renvoie un jeton à envoyer en « Authorization: Bearer ».
export const POST = handle(async (req) => {
  const ip = clientIp(req);
  const t = await getT();
  const body = z
    .object({ email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160), password: z.string().min(1).max(128) })
    .parse(await readJson(req));

  await rateLimit(`login-ip:${ip}`, 30, 900);
  await rateLimit(`login-email:${body.email}`, 8, 900);

  const rows = await q<{ id: string; email: string; name: string; role: string; lang: string; password_hash: string; disabled_at: string | null; email_verified_at: string | null; roles: string[] }>`
    SELECT u.id, u.email, u.name, u.role, u.lang, u.password_hash, u.disabled_at, u.email_verified_at,
           COALESCE((SELECT array_agg(DISTINCT r.role) FROM user_roles r WHERE r.user_id = u.id), ARRAY[]::text[]) AS roles
    FROM users u WHERE lower(u.email) = ${body.email}`;
  const user = rows[0];
  const ok = await bcrypt.compare(body.password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, t("Email ou mot de passe incorrect", "Incorrect email or password"));
  if (user.disabled_at) throw new HttpError(403, t("Ce compte est suspendu. Contactez le support.", "This account is suspended. Please contact support."));

  // Compte créé mais jamais vérifié : on renvoie un code et l'app ouvre l'écran de vérification.
  if (!user.email_verified_at && emailConfigured()) {
    await rateLimit(`verify-send:${body.email}`, 5, 900);
    await sendVerificationCode(user.email, user.name, t);
    throw new HttpError(403, t("Vérifiez votre e-mail : un code vient de vous être envoyé.", "Verify your email: a code has just been sent to you."), "email_not_verified");
  }

  return json({ token: await issueToken(user.id), user: { id: user.id, email: user.email, name: user.name, lang: user.lang, roles: user.roles } });
});
