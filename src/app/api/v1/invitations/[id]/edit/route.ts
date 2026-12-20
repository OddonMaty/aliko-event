import { requireApiUser } from "@/lib/auth";
import { sampleTitles } from "@/lib/content";
import { getCategory, priceUsdCents, TIERS, TIER_INFO } from "@/lib/catalog";
import { handle, json } from "@/lib/http";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation, parseStoredContent } from "@/lib/invitations";
import { toMinorAmount, usdCdfRate } from "@/lib/money";
import { isSaspay } from "@/lib/saspay";
import { loadCatalog } from "@/lib/settings";
import { getTemplate } from "@/lib/templates";
import { isTestPayments } from "@/lib/testmode";
import { appUrl } from "@/lib/utils";

// Tout ce dont l'éditeur de l'app a besoin pour une invitation : contenu, limites par formule, prix, boissons, paiement possible.
export const GET = handle(async (_req, ctx) => {
  const t = await getT();
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  const settings = await loadCatalog();
  const category = getCategory(inv.category);
  const template = getTemplate(inv.template_id);

  const tiers = TIERS.map((tier) => {
    const i = TIER_INFO[tier];
    return {
      id: tier,
      label: td(t.lang, i.label),
      blurb: td(t.lang, i.blurb),
      maxPhotos: i.maxPhotos,
      maxProgram: i.maxProgram,
      music: i.music,
      customSlug: i.customSlug,
      brandingFree: i.brandingFree,
      features: i.features.map((f) => td(t.lang, f)),
      prices: Object.fromEntries(
        settings.guestLimits.map((g) => {
          const usd = priceUsdCents(inv.category as never, tier, g);
          return [String(g), { usd, cdf: toMinorAmount(usd, "CDF") }];
        }),
      ),
    };
  });

  return json({
    invitation: {
      id: inv.id,
      slug: inv.slug,
      url: `${appUrl()}/i/${inv.slug}`,
      status: inv.status,
      templateId: inv.template_id,
      templateName: template ? td(t.lang, template.name) : inv.template_id,
      category: inv.category,
      categoryLabel: category ? td(t.lang, category.label) : inv.category,
      tier: inv.tier,
      guestLimit: inv.guest_limit,
      eventDate: inv.event_date,
      content: parseStoredContent(inv.content),
    },
    sampleTitles: sampleTitles(inv.category as never),
    tiers,
    guestLimits: settings.guestLimits,
    drinks: { presets: settings.drinks.presets, max: settings.drinks.max },
    sections: settings.sections,
    rate: usdCdfRate(),
    payment: isSaspay() ? "saspay" : isTestPayments() ? "test" : "none",
  });
});
