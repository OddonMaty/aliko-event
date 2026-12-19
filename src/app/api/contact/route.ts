import { z } from "zod";

import { q } from "@/lib/db";
import { emailConfigured, esc, layout, sendEmail } from "@/lib/email";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { CONTACT_EMAIL } from "@/lib/legal";
import { assertSameOrigin, audit, clientIp, hashIp, rateLimit, verifyTurnstile } from "@/lib/security";

const KINDS = ["question", "hotel", "transport", "organizer", "other"] as const;

/** Formulaire de contact du site vitrine : questions et candidatures de partenaires. */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  const t = await getT();
  const schema = z.object({
    kind: z.enum(KINDS),
    name: z.string().trim().min(2, t("Indiquez votre nom", "Enter your name")).max(80),
    contact: z.string().trim().min(5, t("Indiquez un e-mail ou un numéro", "Enter an email or a phone number")).max(120),
    organization: z.string().trim().max(120).optional(),
    message: z.string().trim().min(10, t("Écrivez un message d'au moins 10 caractères", "Write a message of at least 10 characters")).max(2000),
    website: z.string().optional(), // piège anti-robots : doit rester vide
    turnstile: z.string().optional(),
  });
  const body = schema.parse(await readJson(req));
  // Un robot remplit le champ caché : on répond « ok » sans rien enregistrer.
  if (body.website) return json({ ok: true });
  await rateLimit(`contact-ip:${ip}`, 5, 3600);
  await verifyTurnstile(body.turnstile, ip);

  const rows = await q<{ id: string }>`
    INSERT INTO contact_messages (kind, name, contact, organization, message, lang, ip_hash)
    VALUES (${body.kind}, ${body.name}, ${body.contact}, ${body.organization || null}, ${body.message}, ${t.lang}, ${hashIp(ip)})
    RETURNING id`;
  await audit(null, "contact.message", "contact_message", rows[0]?.id);

  // Alerte e-mail à l'équipe, si l'envoi d'e-mails et l'adresse de contact sont configurés (sans effet sur la réponse).
  if (CONTACT_EMAIL && emailConfigured()) {
    const html = layout(
      "Nouveau message Aliko Event",
      `<p><b>${esc(body.name)}</b> (${esc(body.contact)})${body.organization ? ` — ${esc(body.organization)}` : ""}<br/>Type : ${esc(body.kind)}</p><p>${esc(body.message).replace(/\n/g, "<br/>")}</p>`,
    );
    await sendEmail(CONTACT_EMAIL, `Contact : ${body.name}`, html).catch(() => false);
  }
  return json({ ok: true });
});
