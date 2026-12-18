import { randomInt } from "node:crypto";
import { z } from "zod";

import { q } from "@/lib/db";
import { emailConfigured, esc, layout, sendEmail } from "@/lib/email";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { audit, clientIp, HttpError, rateLimit } from "@/lib/security";
import { codeHash } from "@/lib/tokens";

/** Demande d'un code de connexion par e-mail (app) : même réponse que le compte existe ou non ; limitation de débit au lieu de Turnstile. */
export const POST = handle(async (req) => {
  const ip = clientIp(req);
  const t = await getT();
  const schema = z.object({ email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160) });
  const body = schema.parse(await readJson(req));
  await rateLimit(`code-ip:${ip}`, 15, 3600);
  await rateLimit(`code-email:${body.email}`, 5, 900);

  if (!emailConfigured()) throw new HttpError(503, t("L'envoi de codes par e-mail n'est pas encore activé. Utilisez votre mot de passe.", "Sending codes by email is not enabled yet. Please use your password."));

  const rows = await q<{ id: string; name: string }>`SELECT id, name FROM users WHERE lower(email) = ${body.email} AND disabled_at IS NULL`;
  const user = rows[0];
  if (user) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await q`INSERT INTO login_codes (email, code_hash, attempts, expires_at)
            VALUES (${body.email}, ${codeHash(body.email, code)}, 0, now() + interval '10 minutes')
            ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, attempts = 0, expires_at = EXCLUDED.expires_at, created_at = now()`;
    await sendEmail(
      body.email,
      `${t("Votre code de connexion : ", "Your sign-in code: ")}${code}`,
      layout(t("Votre code de connexion", "Your sign-in code"), `<p>${t("Bonjour", "Hello")} ${esc(user.name)}${t(", voici votre code. Il est valable 10 minutes et ne sert qu'une fois.", ", here is your code. It is valid for 10 minutes and can only be used once.")}</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:20px 0">${code}</p><p style="color:#888;font-size:12px">${t("Si vous n'avez rien demandé, ignorez ce message : personne ne peut se connecter sans ce code.", "If you did not request this, please ignore this message: nobody can sign in without this code.")}</p>`, t.lang),
    );
    await audit(user.id, "user.login_code_sent", "user", user.id, { via: "app" });
  }
  // Même réponse que le compte existe ou non.
  return json({ ok: true });
});
