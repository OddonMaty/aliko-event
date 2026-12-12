import { randomBytes } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { toMinorAmount } from "@/lib/money";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { createCheckout, isSaspay, saspayUserMessage } from "@/lib/saspay";
import { isTestPayments } from "@/lib/testmode";
import { appUrl } from "@/lib/utils";
import { ticketCommission } from "@/lib/commission";
import { getSettings } from "@/lib/settings";
import { findEvent, markTicketOrderPaid, MAX_PER_ORDER, ticketTypes } from "@/lib/ticketing";


const schema = z.object({
  items: z.array(z.object({ typeId: z.string().uuid(), qty: z.number().int().min(1).max(MAX_PER_ORDER) })).min(1).max(8),
  holders: z.array(z.string().trim().max(80)).max(MAX_PER_ORDER * 8).default([]),
  currency: z.enum(["USD", "CDF"]).default("USD"),
});

// Crée la commande de billets. Le prix est TOUJOURS recalculé ici côté serveur.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`ticket-buy:${user.id}`, 20, 3600);
  const { id } = await ctx.params;
  const ev = await findEvent(id);
  if (!ev || ev.status !== "published") throw new HttpError(404, "Événement introuvable");
  if (Date.parse(ev.starts_at) < Date.now() - 24 * 3600_000) throw new HttpError(400, "Cet événement est terminé");
  const b = schema.parse(await readJson(req));

  const cfg = (await getSettings()).ticketing;
  const types = await ticketTypes(ev.id);
  const merged = new Map<string, number>();
  for (const it of b.items) merged.set(it.typeId, (merged.get(it.typeId) ?? 0) + it.qty);
  let total = 0, count = 0, commission = 0;
  const items: { typeId: string; qty: number }[] = [];
  for (const [typeId, qty] of merged) {
    const t = types.find((x) => x.id === typeId);
    if (!t) throw new HttpError(400, "Billet inconnu");
    if (qty > t.left) throw new HttpError(409, t.left === 0 ? `« ${t.name} » est épuisé` : `« ${t.name} » : il ne reste que ${t.left} place(s)`);
    total += t.price_usd_cents * qty;
    commission += ticketCommission(t.price_usd_cents, cfg) * qty;
    count += qty;
    items.push({ typeId, qty });
  }
  if (count > MAX_PER_ORDER) throw new HttpError(400, `Maximum ${MAX_PER_ORDER} billets par commande`);

  let holders: string[] = [];
  if (ev.nominative) {
    holders = b.holders.slice(0, count);
    if (holders.length < count || holders.some((h) => h.length < 2)) throw new HttpError(400, "Indiquez le nom de chaque personne (billets nominatifs)");
  }

  const free = total === 0;
  const saspay = isSaspay();
  if (!free && !saspay && !isTestPayments()) throw new HttpError(503, "Le paiement des billets sera bientôt disponible");

  const reference = `AT-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`.toUpperCase();
  const rows = await q<{ id: string }>`
    INSERT INTO ticket_orders (event_id, buyer_id, items, holders, total_usd_cents, commission_usd_cents, currency, amount, payment_method, reference)
    VALUES (${ev.id}, ${user.id}, ${JSON.stringify(items)}::jsonb, ${JSON.stringify(holders)}::jsonb, ${total}, ${commission}, ${b.currency}, ${toMinorAmount(total, b.currency)}, ${saspay && !free ? "saspay" : "test"}, ${reference})
    RETURNING id::text AS id`;
  const orderId = rows[0].id;
  // Garde anti-surbooking : deux acheteurs simultanés peuvent passer le contrôle ci-dessus pour les dernières places.
  // Après insertion, on recompte (ventes + réservations en cours, dont la nôtre) ; si on dépasse, on annule notre commande.
  const over = await q<{ name: string }>`
    SELECT tt.name FROM ticket_types tt
    WHERE tt.event_id = ${ev.id} AND tt.id::text = ANY(${items.map((i) => i.typeId)}::text[])
      AND tt.quantity < (SELECT count(*) FROM tickets k WHERE k.ticket_type_id = tt.id AND k.status <> 'void')
        + (SELECT COALESCE(sum((i->>'qty')::int), 0) FROM ticket_orders o, jsonb_array_elements(o.items) i
           WHERE o.event_id = tt.event_id AND o.status = 'pending' AND o.created_at > now() - interval '15 minutes' AND i->>'typeId' = tt.id::text)`;
  if (over[0]) {
    await q`UPDATE ticket_orders SET status = 'cancelled' WHERE id = ${orderId} AND status = 'pending'`;
    throw new HttpError(409, `« ${over[0].name} » : les dernières places viennent d'être prises`);
  }
  if (free) await markTicketOrderPaid(orderId, "FREE");
  if (saspay && !free) {
    try {
      const s = await createCheckout({
        amountMinor: toMinorAmount(total, b.currency),
        currency: b.currency,
        description: `Billets ${ev.title} - Aliko Event`,
        email: user.email,
        name: user.name,
        returnUrl: `${appUrl()}/billets/retour?order=${orderId}`,
      });
      await q`UPDATE ticket_orders SET saspay_session_id = ${s.id} WHERE id = ${orderId}`;
      return json({ orderId, free, totalUsdCents: total, redirectUrl: s.url });
    } catch (e) {
      await q`UPDATE ticket_orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
      console.error("[saspay] billets", e);
      await audit(user.id, "order.provider_error", "ticket_order", orderId, { message: e instanceof Error ? e.message : String(e) });
      throw new HttpError(502, saspayUserMessage(e, "Le service de paiement est momentanément indisponible. Réessayez."));
    }
  }
  return json({ orderId, free, totalUsdCents: total });
});
