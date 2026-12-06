import { BASE_GUESTS, CATEGORIES, TIER_INFO, TIERS } from "@/lib/catalog";
import { handle, json } from "@/lib/http";
import { getSettings } from "@/lib/settings";
import { EVENT_KINDS, SAMPLE_EVENTS } from "@/lib/m-events";
import { TEMPLATES } from "@/lib/templates";

// Catalogue public pour l'app mobile : types d'événement, modèles et prix (cents USD).
export const GET = handle(async () => {
  await getSettings(); // applique les prix et limites réglés par l'administrateur
  return json(
    {
      baseGuests: BASE_GUESTS,
      categories: CATEGORIES.map((c) => ({
        id: c.id, label: c.label, tagline: c.tagline, photo: `/api/sample/${c.id}?w=700`,
        prices: c.prices, extraGuestCents: c.extraGuestCents,
      })),
      templates: TEMPLATES.map((t) => ({
        id: t.id, name: t.name, categories: t.categories,
        palette: { bg: t.palette.bg, fg: t.palette.fg, accent: t.palette.accent },
      })),
      eventKinds: EVENT_KINDS,
      events: SAMPLE_EVENTS.map((e) => ({ id: e.id, kind: e.kind, title: e.title, subtitle: e.subtitle, date: e.date, place: e.place, priceCents: e.priceCents })),
      tiers: TIERS.map((id) => ({ id, label: TIER_INFO[id].label, blurb: TIER_INFO[id].blurb, features: TIER_INFO[id].features.slice(0, 4) })),
    },
    200,
    { "Cache-Control": "public, max-age=60, s-maxage=60" },
  );
});
