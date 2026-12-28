import { getCurrentUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { usdCdfRate } from "@/lib/money";
import { isSaspay } from "@/lib/saspay";
import { HttpError } from "@/lib/security";
import { isTestPayments } from "@/lib/testmode";
import { findEvent, MAX_PER_ORDER, ticketTypes } from "@/lib/ticketing";

// Fiche d'un événement pour l'app : infos, types de billets avec places restantes, taux USD/CDF, paiement possible.
// L'identifiant peut être l'identifiant ou l'adresse courte (slug) de l'événement.
export const GET = handle(async (_req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  const ev = await findEvent(id);
  if (!ev) throw new HttpError(404, "Événement introuvable");
  if (ev.status !== "published") {
    const u = await getCurrentUser();
    if (!u || (u.id !== ev.organizer_id && u.role !== "admin")) throw new HttpError(404, "Événement introuvable");
  }
  const types = await ticketTypes(ev.id);
  return json({
    event: {
      id: ev.id, slug: ev.slug, title: ev.title, description: ev.description, kind: ev.kind, venue: ev.venue, city: ev.city,
      startsAt: ev.starts_at, coverUrl: ev.cover_url, nominative: ev.nominative, details: ev.details ?? {}, status: ev.status,
      ended: Date.parse(ev.starts_at) < Date.now() - 24 * 3600_000,
    },
    types: types.map((t) => ({ id: t.id, name: t.name, priceUsdCents: t.price_usd_cents, left: t.left })),
    rate: usdCdfRate(),
    maxPerOrder: MAX_PER_ORDER,
    payment: isSaspay() ? "saspay" : isTestPayments() ? "test" : "none",
  });
});
