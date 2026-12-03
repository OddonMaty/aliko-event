import { randomBytes } from "node:crypto";
import { z } from "zod";

import { q } from "@/lib/db";
import { button, layout, sendEmail } from "@/lib/email";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { assertSameOrigin, audit, clientIp, rateLimit, verifyTurnstile } from "@/lib/security";
import { sha256 } from "@/lib/tokens";
import { appUrl } from "@/lib/utils";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  const t = await getT();
  const schema = z.object({ email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160), turnstile: z.string().optional() });
  const body = schema.parse(await readJson(req));
  await rateLimit(`forgot-ip:${ip}`, 10, 3600);
  await rateLimit(`forgot-email:${body.email}`, 3, 3600);
  await verifyTurnstile(body.turnstile, ip);

  const rows = await q<{ id: string; name: string }>`SELECT id, name FROM users WHERE lower(email) = ${body.email} AND disabled_at IS NULL`;
  const user = rows[0];
  if (user) {
    const token = randomBytes(32).toString("base64url");
    await q`DELETE FROM password_resets WHERE user_id = ${user.id}`;
    await q`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (${sha256(token)}, ${user.id}, now() + interval '1 hour')`;
    await sendEmail(
      body.email,
      t("Réinitialiser votre mot de passe", "Reset your password"),
      layout(t("Réinitialiser votre mot de passe", "Reset your password"), `<p>${t("Bonjour", "Hello")} ${user.name.replace(/[<>&"']/g, "")}${t(", cliquez sur le bouton pour choisir un nouveau mot de passe. Ce lien est valable 1 heure.", ", click the button to choose a new password. This link is valid for 1 hour.")}</p>${button(`${appUrl()}/reinitialiser?token=${token}`, t("Choisir un nouveau mot de passe", "Choose a new password"))}<p style="color:#888;font-size:12px">${t("Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.", "If you did not make this request, please ignore this message.")}</p>`, t.lang),
    );
    await audit(user.id, "user.password_reset_requested", "user", user.id);
  }
  // Même réponse que le compte existe ou non : on ne révèle pas qui a un compte.
  return json({ ok: true });
});
