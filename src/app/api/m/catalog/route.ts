import { BASE_GUESTS, CATEGORIES, TIER_INFO, TIERS } from "@/lib/catalog";
import { handle, json } from "@/lib/http";
import { getSettings } from "@/lib/settings";
import { EVENT_KINDS, SAMPLE_EVENTS } from "@/lib/m-events";
import { commissionLabel } from "@/lib/commission";
import { q } from "@/lib/db";
import { TEMPLATES } from "@/lib/templates";

// Catalogue public pour l'app mobile : types d'événement, modèles et prix (cents USD).
export const GET = handle(async () => {
  const real = await q<{ slug: string; kind: string; title: string; venue: string; city: string; day: string; from: number; cover: string | null }>`
    SELECT e.slug, e.cover_url AS cover, e.kind, e.title, e.venue, e.city, to_char(e.starts_at AT TIME ZONE 'Africa/Lubumbashi', 'YYYY-MM-DD') AS day,
      COALESCE((SELECT min(price_usd_cents) FROM ticket_types t WHERE t.event_id = e.id), 0)::int AS "from"
    FROM events e WHERE e.status = 'published' AND e.starts_at > now() - interval '1 day' ORDER BY e.starts_at LIMIT 100`;
  const cfg = (await getSettings()).ticketing;
  // applique les prix et limites réglés par l'administrateur
  return json(
    {
      baseGuests: BASE_GUESTS,
      commission: commissionLabel(cfg),
      categories: CATEGORIES.map((c) => ({
        id: c.id, label: c.label, tagline: c.tagline, photo: `/api/sample/${c.id}?w=700`,
        prices: c.prices, extraGuestCents: c.extraGuestCents,
      })),
      templates: TEMPLATES.map((t) => ({
        id: t.id, name: t.name, categories: t.categories,
        palette: { bg: t.palette.bg, fg: t.palette.fg, accent: t.palette.accent },
      })),
      eventKinds: EVENT_KINDS,
      events: [
        ...real.map((e) => ({ id: e.slug, slug: e.slug, kind: e.kind, title: e.title, subtitle: e.venue, date: e.day, place: e.city, priceCents: e.from, sample: false, cover: e.cover })),
        ...(real.length ? [] : SAMPLE_EVENTS.map((e) => ({ ...e, sample: true }))),
      ].map((e) => ({ cover: (e as { cover?: string | null }).cover ?? null, id: e.id, slug: (e as { slug?: string }).slug ?? null, sample: e.sample, kind: e.kind, title: e.title, subtitle: e.subtitle, date: e.date, place: e.place, priceCents: e.priceCents })),
      tiers: TIERS.map((id) => ({ id, label: TIER_INFO[id].label, blurb: TIER_INFO[id].blurb, features: TIER_INFO[id].features.slice(0, 4) })),
    },
    200,
    { "Cache-Control": "public, max-age=20, s-maxage=20" },
  );
});
