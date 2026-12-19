import bcrypt from "bcryptjs";
import { z } from "zod";

import { issueToken } from "@/lib/auth";
import { q } from "@/lib/db";
import { button, emailConfigured, layout, sendEmail } from "@/lib/email";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { sendVerificationCode } from "@/lib/otp";
import { audit, clientIp, HttpError, rateLimit } from "@/lib/security";
import { appUrl } from "@/lib/utils";

/** Inscription depuis l'app : crée le compte et renvoie un jeton (pas de cookie). Protégée par limitation de débit (Turnstile est réservé au site). */
export const POST = handle(async (req) => {
  const ip = clientIp(req);
  const t = await getT();
  const body = z
    .object({
      name: z.string().trim().min(2, t("Nom trop court", "Name too short")).max(80),
      email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160),
      phone: z.string().trim().max(30).regex(/^[+\d\s().-]*$/, t("Numéro invalide", "Invalid number")).optional().default(""),
      password: z.string().min(8, t("8 caractères minimum", "At least 8 characters")).max(128),
    })
    .parse(await readJson(req));
  await rateLimit(`register:${ip}`, 10, 3600);
  await rateLimit(`register-email:${body.email}`, 5, 3600);

  // Si l'envoi d'e-mails est actif, le compte doit être vérifié par un code à 6 chiffres avant la première connexion.
  const verify = emailConfigured();
  const hash = await bcrypt.hash(body.password, 11);
  const rows = await q<{ id: string }>`
    INSERT INTO users (email, password_hash, name, phone, lang, email_verified_at)
    VALUES (${body.email}, ${hash}, ${body.name}, ${body.phone || null}, ${t.lang}, ${verify ? null : new Date().toISOString()}::timestamptz)
    ON CONFLICT DO NOTHING
    RETURNING id`;
  const id = rows[0]?.id;
  if (!id) throw new HttpError(409, t("Un compte existe déjà avec cet email. Connectez-vous.", "An account already exists with this email. Please sign in."));

  await audit(id, "user.registered", "user", id, { via: "app" });
  if (verify) {
    await sendVerificationCode(body.email, body.name, t);
    return json({ verify: true, email: body.email }, 201);
  }
  await sendEmail(body.email, t("Bienvenue sur Aliko Event", "Welcome to Aliko Event"), layout(`${t("Bienvenue,", "Welcome,")} ${body.name}`, `<p>${t("Votre compte est prêt. Choisissez un modèle, personnalisez-le et envoyez le lien à vos invités.", "Your account is ready. Pick a template, customize it and send the link to your guests.")}</p>${button(`${appUrl()}/modeles`, t("Voir les modèles", "Browse templates"))}`, t.lang)).catch(() => undefined);
  return json({ token: await issueToken(id), user: { id, email: body.email, name: body.name, lang: t.lang, roles: [] } }, 201);
});
