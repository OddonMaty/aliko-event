import { requireApiUser } from "@/lib/auth";
import { getCategory } from "@/lib/catalog";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { expiryFromEventDate, getOwnedInvitation, parseStoredContent, todayKinshasa } from "@/lib/invitations";
import { loadCatalog } from "@/lib/settings";
import { assertSameOrigin, audit, HttpError } from "@/lib/security";

export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);

  if (inv.status === "awaiting_payment" || inv.status === "unpaid") throw new HttpError(402, t("Paiement requis avant publication", "Payment required before publishing"));
  if (inv.status !== "draft" && inv.status !== "published") throw new HttpError(403, t("Publication impossible", "Could not publish"));

  const content = parseStoredContent(inv.content);
  const sample = getCategory(inv.category)?.sample;
  if (!content.title || content.title === sample?.title) throw new HttpError(400, t("Personnalisez le titre avant de publier", "Customize the title before publishing"));
  if (!content.date) throw new HttpError(400, t("Indiquez la date de l'événement", "Enter the event date"));
  if (!content.venueName) throw new HttpError(400, t("Indiquez le lieu de l'événement", "Enter the event venue"));

  if (content.date < todayKinshasa()) throw new HttpError(400, t("La date de l'événement est déjà passée", "The event date has already passed"));

  const grace = (await loadCatalog()).retention.graceDays;
  await q`
    UPDATE invitations SET status = 'published', published_at = COALESCE(published_at, now()),
      event_date = ${content.date}::date, expires_at = ${expiryFromEventDate(content.date, grace)}::timestamptz, updated_at = now()
    WHERE id = ${inv.id} AND user_id = ${user.id}`;
  await audit(user.id, "invitation.published", "invitation", inv.id);
  return json({ ok: true, slug: inv.slug });
});
