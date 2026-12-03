import bcrypt from "bcryptjs";
import { z } from "zod";

import { createSession, safeNext } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { button, layout, sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/utils";
import { assertSameOrigin, clientIp, HttpError, rateLimit, verifyTurnstile, audit } from "@/lib/security";

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  const t = await getT();
  const schema = z.object({
    name: z.string().trim().min(2, t("Nom trop court", "Name too short")).max(80),
    email: z.string().trim().toLowerCase().email(t("Email invalide", "Invalid email")).max(160),
    phone: z.string().trim().max(30).regex(/^[+\d\s().-]*$/, t("Numéro invalide", "Invalid number")).optional().default(""),
    password: z.string().min(8, t("8 caractères minimum", "At least 8 characters")).max(128),
    turnstile: z.string().optional(),
    next: z.string().optional(),
  });
  await rateLimit(`register:${ip}`, 10, 3600);

  const body = schema.parse(await readJson(req));
  await verifyTurnstile(body.turnstile, ip);

  const hash = await bcrypt.hash(body.password, 11);
  const rows = await q<{ id: string }>`
    INSERT INTO users (email, password_hash, name, phone, lang)
    VALUES (${body.email}, ${hash}, ${body.name}, ${body.phone || null}, ${t.lang})
    ON CONFLICT DO NOTHING
    RETURNING id`;
  if (!rows[0]) throw new HttpError(409, t("Un compte existe déjà avec cet email. Connectez-vous.", "An account already exists with this email. Please sign in."));

  await createSession(rows[0].id);
  await audit(rows[0].id, "user.registered", "user", rows[0].id);
  await sendEmail(body.email, t("Bienvenue sur Aliko Event", "Welcome to Aliko Event"), layout(`${t("Bienvenue,", "Welcome,")} ${body.name}`, `<p>${t("Votre compte est prêt. Choisissez un modèle, personnalisez-le et envoyez le lien à vos invités.", "Your account is ready. Pick a template, customize it and send the link to your guests.")}</p>${button(`${appUrl()}/modeles`, t("Voir les modèles", "Browse templates"))}`, t.lang));
  return json({ ok: true, next: safeNext(body.next) });
});
