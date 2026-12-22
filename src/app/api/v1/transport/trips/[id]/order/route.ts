import { randomBytes } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { ticketCommission } from "@/lib/commission";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { toMinorAmount } from "@/lib/money";
import { createCheckout, isSaspay, saspayUserMessage } from "@/lib/saspay";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";
import { getSettings } from "@/lib/settings";
import { isTestPayments } from "@/lib/testmode";
import { findTrip, ID_TYPES, isSellable, markTransportOrderPaid, MAX_PASSENGERS, tripClasses } from "@/lib/transport";
import { appUrl } from "@/lib/utils";

const phone = z.string().trim().min(6).max(24).regex(/^[0-9+() .-]+$/, "Numéro de téléphone invalide");
const passenger = z.object({
  fullName: z.string().trim().min(3, "Indiquez le nom complet du passager").max(80),
  phone,
  idType: z.enum(ID_TYPES),
  idNumber: z.string().trim().min(4, "Numéro de pièce trop court").max(40),
  emergencyName: z.string().trim().min(2, "Indiquez le nom du contact d'urgence").max(80),
  emergencyPhone: phone,
});
const schema = z.object({
  classId: z.string().uuid(),
  passengers: z.array(passenger).min(1).max(MAX_PASSENGERS),
  currency: z.enum(["USD", "CDF"]).default("USD"),
});

// Crée la commande de voyage (un billet par passager). Le prix est TOUJOURS recalculé ici côté serveur.
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`transport-buy:${user.id}`, 20, 3600);
  const { id } = (await ctx.params) as { id: string };
  const trip = await findTrip(id);
  if (!trip || trip.status !== "published" || (trip.is_demo && !isTestPayments())) throw new HttpError(404, "Départ introuvable");
  if (!isSellable(trip)) throw new HttpError(400, "La vente de ce départ est fermée");
  const b = schema.parse(await readJson(req));
  const count = b.passengers.length;

  const cls = (await tripClasses(trip.id)).find((c) => c.id === b.classId);
  if (!cls) throw new HttpError(400, "Classe inconnue");
  if (count > cls.left) throw new HttpError(409, cls.left === 0 ? `« ${cls.name} » est complet` : `« ${cls.name} » : il ne reste que ${cls.left} place(s)`);

  const cfg = (await getSettings()).transport;
  const total = cls.price_usd_cents * count;
  const commission = ticketCommission(cls.price_usd_cents, cfg) * count;
  const free = total === 0;
  const saspay = isSaspay();
  if (!free && !saspay && !isTestPayments()) throw new HttpError(503, "Le paiement des billets de voyage sera bientôt disponible");

  const reference = `TR-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`.toUpperCase();
  const items = [{ classId: cls.id, qty: count }];
  const rows = await q<{ id: string }>`
    INSERT INTO transport_orders (trip_id, buyer_id, items, passengers, total_usd_cents, commission_usd_cents, currency, amount, payment_method, reference)
    VALUES (${trip.id}, ${user.id}, ${JSON.stringify(items)}::jsonb, ${JSON.stringify(b.passengers)}::jsonb, ${total}, ${commission}, ${b.currency}, ${toMinorAmount(total, b.currency)}, ${saspay && !free ? "saspay" : "test"}, ${reference})
    RETURNING id::text AS id`;
  const orderId = rows[0].id;

  // Garde anti-surbooking : deux acheteurs simultanés peuvent passer le contrôle ci-dessus pour les dernières places.
  const over = await q<{ name: string }>`
    SELECT k.name FROM transport_classes k
    WHERE k.id = ${cls.id}
      AND k.quantity < (SELECT count(*) FROM transport_tickets x WHERE x.class_id = k.id AND x.status <> 'void')
        + (SELECT COALESCE(sum((i->>'qty')::int), 0) FROM transport_orders o, jsonb_array_elements(o.items) i
           WHERE o.trip_id = k.trip_id AND o.status = 'pending' AND o.created_at > now() - interval '15 minutes' AND i->>'classId' = k.id::text)`;
  if (over[0]) {
    await q`UPDATE transport_orders SET status = 'cancelled' WHERE id = ${orderId} AND status = 'pending'`;
    throw new HttpError(409, `« ${over[0].name} » : les dernières places viennent d'être prises`);
  }

  if (free) await markTransportOrderPaid(orderId, "FREE");
  if (saspay && !free) {
    try {
      const s = await createCheckout({
        amountMinor: toMinorAmount(total, b.currency),
        currency: b.currency,
        description: `Voyage ${trip.from_city} - ${trip.to_city} - Aliko Event`,
        email: user.email,
        name: user.name,
        returnUrl: `${appUrl()}/transport/retour?order=${orderId}`,
      });
      await q`UPDATE transport_orders SET saspay_session_id = ${s.id} WHERE id = ${orderId}`;
      return json({ orderId, free, totalUsdCents: total, redirectUrl: s.url });
    } catch (e) {
      await q`UPDATE transport_orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
      console.error("[saspay] transport", e);
      await audit(user.id, "order.provider_error", "transport_order", orderId, { message: e instanceof Error ? e.message : String(e) });
      throw new HttpError(502, saspayUserMessage(e, "Le service de paiement est momentanément indisponible. Réessayez."));
    }
  }
  return json({ orderId, free, totalUsdCents: total });
});
