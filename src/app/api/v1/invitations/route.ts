import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { CATEGORY_IDS } from "@/lib/catalog";
import { applySections, sampleContent } from "@/lib/content";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { isLang } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { assertSameOrigin, audit, HttpError, randomSlug, rateLimit } from "@/lib/security";
import { loadCatalog } from "@/lib/settings";
import { getTemplate } from "@/lib/templates";

export { GET } from "../../m/invitations/route";

const MAX_UNPAID = 10;

const schema = z.object({
  templateId: z.string().max(50),
  category: z.enum(CATEGORY_IDS),
  lang: z.string().optional(),
});

// Crée un brouillon non payé : l'organisateur personnalise son invitation AVANT de choisir sa formule et de payer.
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-create:${user.id}`, 20, 3600);

  const body = schema.parse(await readJson(req));
  const template = getTemplate(body.templateId);
  if (!template || !template.categories.includes(body.category)) throw new HttpError(400, t("Design indisponible pour cette catégorie", "Design unavailable for this category"));

  const [{ n }] = await q<{ n: number }>`SELECT count(*)::int AS n FROM invitations WHERE user_id = ${user.id} AND status = 'unpaid'`;
  if (n >= MAX_UNPAID) throw new HttpError(409, t("Vous avez déjà beaucoup de brouillons : supprimez-en avant d'en créer un autre.", "You already have many drafts: delete some before creating another."));

  const settings = await loadCatalog();
  const lang = isLang(body.lang) ? body.lang : t.lang;
  const content = JSON.stringify(applySections(sampleContent(body.category, settings.drinks.defaults, lang), settings.sections, settings.drinks.max));
  const rows = await q<{ id: string }>`
    INSERT INTO invitations (user_id, slug, template_id, category, tier, guest_limit, status, content)
    VALUES (${user.id}, ${randomSlug()}, ${body.templateId}, ${body.category}, 'standard', 50, 'unpaid', ${content}::jsonb)
    RETURNING id`;
  await audit(user.id, "invitation.draft_created", "invitation", rows[0].id, { category: body.category, templateId: body.templateId });
  return json({ id: rows[0].id }, 201);
});
