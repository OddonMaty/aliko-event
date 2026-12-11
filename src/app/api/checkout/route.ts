import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { CATEGORY_IDS, getCategory, isGuestLimit, priceUsdCents, TIERS, TIER_INFO } from "@/lib/catalog";
import { applySections, sampleContent } from "@/lib/content";
import { loadCatalog } from "@/lib/settings";
import { getSql, q } from "@/lib/db";
import { FlexpayError, normalizeDrcPhone, requestCardPayment, requestMobilePayment } from "@/lib/flexpay";
import { handle, json, readJson } from "@/lib/http";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { flexpayAmount, toMinorAmount } from "@/lib/money";
import { assertSameOrigin, audit, HttpError, rateLimit, randomSlug } from "@/lib/security";
import { createCheckout, isSaspay, SaspayError } from "@/lib/saspay";
import { isTestPayments } from "@/lib/testmode";
import { getTemplate } from "@/lib/templates";
import { appUrl } from "@/lib/utils";

const schema = z.object({
  templateId: z.string().max(50),
  category: z.enum(CATEGORY_IDS),
  tier: z.enum(TIERS),
  guests: z.number().int().refine(isGuestLimit, "Nombre d'invités non proposé").default(50),
  method: z.enum(["mobile", "card", "test"]),
  currency: z.enum(["USD", "CDF"]),
  phone: z.string().max(30).optional().default(""),
});

export const POST = handle(async (req) => {
  const t = await getT();
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`checkout:${user.id}`, 8, 3600);

  const settings = await loadCatalog();
  const body = schema.parse(await readJson(req));
  const saspay = isSaspay();
  if (body.method === "test" && (saspay || !isTestPayments())) throw new HttpError(403, t("Le mode test est désactivé", "Test mode is disabled"));
  const template = getTemplate(body.templateId);
  if (!template || !template.categories.includes(body.category)) throw new HttpError(400, t("Design indisponible pour cette catégorie", "Design unavailable for this category"));
  const category = getCategory(body.category)!;

  // Le prix est TOUJOURS calculé côté serveur (jamais envoyé par le navigateur).
  const usdCents = priceUsdCents(body.category, body.tier, body.guests);
  const amount = toMinorAmount(usdCents, body.currency);

  let phone: string | null = null;
  if (body.method === "mobile" && !saspay) {
    phone = normalizeDrcPhone(body.phone);
    if (!phone) throw new HttpError(400, t("Numéro Mobile Money invalide (ex. 0990000000)", "Invalid Mobile Money number (e.g. 0990000000)"));
  }

  const orderId = randomUUID();
  const invitationId = randomUUID();
  const reference = `AE-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`.toUpperCase();
  const slug = randomSlug();
  const content = JSON.stringify(applySections(sampleContent(body.category, settings.drinks.defaults, t.lang), settings.sections, settings.drinks.max));

  const sql = getSql();
  await sql.transaction([
    sql`INSERT INTO orders (id, user_id, template_id, category, tier, guest_limit, amount_usd_cents, currency, amount, payment_method, phone, reference)
        VALUES (${orderId}, ${user.id}, ${body.templateId}, ${body.category}, ${body.tier}, ${body.guests}, ${usdCents}, ${body.currency}, ${amount}, ${body.method}, ${phone}, ${reference})`,
    sql`INSERT INTO invitations (id, order_id, user_id, slug, template_id, category, tier, guest_limit, status, content)
        VALUES (${invitationId}, ${orderId}, ${user.id}, ${slug}, ${body.templateId}, ${body.category}, ${body.tier}, ${body.guests}, 'awaiting_payment', ${content}::jsonb)`,
  ]);
  await audit(user.id, "order.created", "order", orderId, { tier: body.tier, category: body.category, guests: body.guests, currency: body.currency });

  if (body.method === "test") return json({ orderId, next: `/acheter/simulation?order=${orderId}` });

  if (saspay) {
    const returnUrl = `${appUrl()}/acheter/retour?order=${orderId}`;
    try {
      const s = await createCheckout({
        amountMinor: amount,
        currency: body.currency,
        description: t(
          `Invitation ${category.label} (${TIER_INFO[body.tier].label}, ${body.guests} invités) - Aliko Event`,
          `${td(t.lang, category.label)} invitation (${td(t.lang, TIER_INFO[body.tier].label)}, ${body.guests} guests) - Aliko Event`,
        ),
        email: user.email,
        name: user.name,
        returnUrl,
      });
      await q`UPDATE orders SET saspay_session_id = ${s.id} WHERE id = ${orderId}`;
      return json({ orderId, redirectUrl: s.url });
    } catch (e) {
      await q`UPDATE orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
      await audit(user.id, "order.provider_error", "order", orderId, { message: e instanceof Error ? e.message : String(e) });
      if (e instanceof SaspayError) console.error("[saspay]", e.message);
      throw new HttpError(502, t("Le service de paiement est momentanément indisponible. Réessayez.", "The payment service is temporarily unavailable. Please try again."));
    }
  }

  const callbackSecret = process.env.FLEXPAY_CALLBACK_SECRET;
  if (!callbackSecret) throw new Error("FLEXPAY_CALLBACK_SECRET manquant");
  const base = appUrl();
  const callbackUrl = `${base}/api/flexpay/callback?t=${encodeURIComponent(callbackSecret)}`;
  const returnUrl = `${base}/acheter/retour?order=${orderId}`;
  const flexAmount = flexpayAmount(amount, body.currency);

  try {
    if (body.method === "mobile") {
      const res = await requestMobilePayment({ reference, phone: phone!, amount: flexAmount, currency: body.currency, callbackUrl });
      await q`UPDATE orders SET flexpay_order_number = ${res.orderNumber} WHERE id = ${orderId}`;
      return json({ orderId, next: `/acheter/retour?order=${orderId}` });
    }
    const res = await requestCardPayment({
      reference,
      amount: flexAmount,
      currency: body.currency,
      description: t(
        `Invitation ${category.label} (${TIER_INFO[body.tier].label}, ${body.guests} invités) - Aliko Event`,
        `${td(t.lang, category.label)} invitation (${td(t.lang, TIER_INFO[body.tier].label)}, ${body.guests} guests) - Aliko Event`,
      ),
      callbackUrl,
      approveUrl: returnUrl,
      cancelUrl: `${returnUrl}&r=cancel`,
      declineUrl: `${returnUrl}&r=decline`,
    });
    if (res.orderNumber) await q`UPDATE orders SET flexpay_order_number = ${res.orderNumber} WHERE id = ${orderId}`;
    return json({ orderId, redirectUrl: res.url });
  } catch (e) {
    await q`UPDATE orders SET status = 'failed' WHERE id = ${orderId} AND status = 'pending'`;
    await audit(user.id, "order.provider_error", "order", orderId, { message: e instanceof Error ? e.message : String(e) });
    if (e instanceof FlexpayError) throw new HttpError(502, e.message);
    throw new HttpError(502, t("Le service de paiement est momentanément indisponible. Réessayez.", "The payment service is temporarily unavailable. Please try again."));
  }
});
