import { isSampleToken } from "@/lib/samples";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { TIER_INFO } from "@/lib/catalog";
import { loadCatalog } from "@/lib/settings";
import { applySections, contentSchema, customSlugSchema, enforceTierLimits } from "@/lib/content";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { expiryFromEventDate, getOwnedInvitation, todayKinshasa } from "@/lib/invitations";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

const body = z.object({ content: z.unknown(), slug: z.string().optional() });

export const PUT = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-save:${user.id}`, 120, 600);
  const { id } = (await ctx.params) as { id: string };

  const inv = await getOwnedInvitation(id, user.id);
  if (inv.status !== "draft" && inv.status !== "published" && inv.status !== "unpaid") {
    throw new HttpError(403, inv.status === "awaiting_payment" ? t("Paiement requis avant modification", "Payment required before editing") : t("Cette invitation ne peut pas être modifiée", "This invitation can no longer be edited"));
  }

  const parsed = body.parse(await readJson(req));
  const settings = await loadCatalog();
  const content = applySections(contentSchema.parse(parsed.content), settings.sections, settings.drinks.max);
  try {
    enforceTierLimits(content, inv.tier, t.lang);
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : t("Limites du palier dépassées", "Plan limits exceeded"));
  }

  // Les photos doivent avoir été téléversées pour CETTE invitation.
  for (const url of content.photos) {
    if (isSampleToken(url)) continue;
    if (!new URL(url).pathname.startsWith(`/inv/${inv.id}/`)) throw new HttpError(400, t("Photo non autorisée", "Photo not allowed"));
  }

  if (content.music) {
    let ok = false;
    try { ok = new URL(content.music).pathname.startsWith(`/inv/${inv.id}/`); } catch { /* adresse invalide */ }
    if (!ok) throw new HttpError(400, t("Musique non autorisée", "Music not allowed"));
  }

  let slug = inv.slug;
  if (parsed.slug && parsed.slug !== inv.slug) {
    if (!TIER_INFO[inv.tier].customSlug) throw new HttpError(403, t("Le lien personnalisé est réservé au palier Premium", "Custom links are reserved for the Premium plan"));
    const slugCheck = customSlugSchema.safeParse(parsed.slug);
    if (!slugCheck.success) {
      const reserved = slugCheck.error.issues[0]?.message === "Ce lien est réservé";
      throw new HttpError(400, reserved ? t("Ce lien est réservé", "This link is reserved") : t("3 à 40 caractères : lettres minuscules, chiffres et tirets", "3 to 40 characters: lowercase letters, numbers and hyphens"));
    }
    slug = slugCheck.data;
  }

  // Une date passée est refusée si elle change : l'invitation serait supprimée dès la nuit suivante.
  if (content.date && content.date !== inv.event_date && content.date < todayKinshasa()) {
    throw new HttpError(400, t("La date de l'événement est déjà passée", "The event date has already passed"));
  }
  // Une invitation en ligne doit garder une date : sans elle, son lien n'expirerait jamais.
  if (inv.status === "published" && !content.date) throw new HttpError(400, t("La date de l'événement est obligatoire pour une invitation publiée", "The event date is required for a published invitation"));
  const expires = content.date ? expiryFromEventDate(content.date, settings.retention.graceDays) : null;
  try {
    await q`
      UPDATE invitations SET
        content = ${JSON.stringify(content)}::jsonb,
        event_date = NULLIF(${content.date}, '')::date,
        slug = ${slug},
        expires_at = ${expires}::timestamptz,
        updated_at = now()
      WHERE id = ${inv.id} AND user_id = ${user.id}`;
  } catch (e) {
    if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "23505") {
      throw new HttpError(409, t("Ce lien est déjà utilisé, choisissez-en un autre", "This link is already in use, please choose another"));
    }
    throw e;
  }
  await audit(user.id, "invitation.saved", "invitation", inv.id);
  return json({ ok: true, slug });
});
