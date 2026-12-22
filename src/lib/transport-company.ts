import { getSql, q } from "./db";
import { button, esc, layout, sendEmail } from "./email";
import { isLang, makeT } from "./i18n";
import { formatUsdCents } from "./money";
import { audit, HttpError } from "./security";
import { getSettings } from "./settings";
import { isTestPayments } from "./testmode";
import { appUrl } from "./utils";

/** Compagnies qu'un compte gère (rôle transport_company). L'admin voit toutes les compagnies réelles (et la démo en mode test). */
export async function managedCompanies(userId: string, isAdmin: boolean): Promise<{ id: string; name: string; mode: "boat" | "bus" | "both" }[]> {
  const demo = isTestPayments();
  if (isAdmin) {
    return q`SELECT id::text AS id, name, mode FROM transport_companies WHERE active AND (is_demo = false OR ${demo}::boolean) ORDER BY name`;
  }
  return q`
    SELECT c.id::text AS id, c.name, c.mode FROM transport_companies c
    JOIN user_roles r ON r.scope_id = c.id AND r.user_id = ${userId} AND r.role = 'transport_company'
    WHERE c.active ORDER BY c.name`;
}

export async function assertManagesCompany(companyId: string, userId: string, isAdmin: boolean) {
  const list = await managedCompanies(userId, isAdmin);
  const c = list.find((x) => x.id === companyId);
  if (!c) throw new HttpError(404, "Compagnie introuvable");
  return c;
}

// ─── Remboursements ────────────────────────────────────────────────────────────────────────────────
// Remboursement = commande « refunded » + billets « void » (l'embarquement les refuse). Le renvoi de l'argent
// se fait ensuite chez l'opérateur et se consigne dans l'admin (refund_done_at). La commission est rendue avec le billet.

/** Rembourse une commande de voyage payée. `force` : annulation du départ (même si un billet a été embarqué). */
export async function refundTransportOrder(orderId: string, reason: string, force: boolean): Promise<boolean> {
  const sql = getSql();
  const res = await sql.transaction([
    sql`UPDATE transport_tickets SET status = 'void'
        WHERE order_id = ${orderId} AND status <> 'void'
          AND EXISTS (SELECT 1 FROM transport_orders WHERE id = ${orderId} AND status = 'paid')
          AND (${force}::boolean OR NOT EXISTS (SELECT 1 FROM transport_tickets WHERE order_id = ${orderId} AND status = 'boarded'))`,
    sql`UPDATE transport_orders SET status = 'refunded', refunded_at = now(), refund_reason = ${reason},
          refund_done_at = CASE WHEN total_usd_cents = 0 THEN now() ELSE NULL END
        WHERE id = ${orderId} AND status = 'paid'
          AND (${force}::boolean OR NOT EXISTS (SELECT 1 FROM transport_tickets WHERE order_id = ${orderId} AND status = 'boarded'))
        RETURNING id`,
  ]);
  return Array.isArray(res[1]) && res[1].length > 0;
}

async function notifyTravelBuyer(orderId: string, kind: "trip" | "buyer", reason: string | null) {
  try {
    const r = (await q<{ email: string; name: string; lang: string | null; from_city: string; to_city: string; departs_at: string; total: number; reference: string }>`
      SELECT u.email, u.name, u.lang, t.from_city, t.to_city, t.departs_at::text AS departs_at, o.total_usd_cents AS total, o.reference
      FROM transport_orders o JOIN users u ON u.id = o.buyer_id JOIN transport_trips t ON t.id = o.trip_id WHERE o.id = ${orderId}`)[0];
    if (!r) return;
    const t = makeT(isLang(r.lang) ? r.lang : "fr");
    const lang = isLang(r.lang) ? r.lang : "fr";
    const name = esc(r.name.replace(/[<>&"']/g, ""));
    const when = new Date(r.departs_at).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Lubumbashi" });
    const route = `${esc(r.from_city)} → ${esc(r.to_city)}`;
    const intro = kind === "trip"
      ? t(`Le départ ${route} du ${esc(when)} a été annulé par la compagnie.${reason ? ` Motif : ${esc(reason)}.` : ""}`, `The ${route} trip on ${esc(when)} was cancelled by the company.${reason ? ` Reason: ${esc(reason)}.` : ""}`)
      : t(`Votre demande est prise en compte : vos billets ${route} du ${esc(when)} sont annulés.`, `Your request is confirmed: your ${route} tickets for ${esc(when)} are cancelled.`);
    const refund = r.total > 0
      ? t(`Vous serez remboursé de <strong>${formatUsdCents(r.total)}</strong> (réf. ${esc(r.reference)}). Nous vous contactons si une information est nécessaire.`, `You will be refunded <strong>${formatUsdCents(r.total)}</strong> (ref. ${esc(r.reference)}). We will contact you if we need more information.`)
      : "";
    await sendEmail(r.email, t("Billets de voyage annulés et remboursement", "Travel tickets cancelled and refund"),
      layout(t("Billets annulés", "Tickets cancelled"), `<p>${t("Bonjour", "Hello")} ${name},</p><p>${intro}</p><p>${refund}</p>${button(`${appUrl()}`, "Aliko Event")}`, lang));
  } catch (e) {
    console.error("[transport-refund-email]", e);
  }
}

/** Annule un départ : plus en vente, commandes en attente fermées, toutes les commandes payées remboursées, acheteurs prévenus. */
export async function cancelTrip(tripId: string, reason: string, actor: string): Promise<{ orders: number; cents: number }> {
  const t = (await q<{ departs_at: string; status: string }>`SELECT departs_at::text AS departs_at, status FROM transport_trips WHERE id = ${tripId}`)[0];
  if (!t) throw new HttpError(404, "Départ introuvable");
  if (t.status === "cancelled") throw new HttpError(409, "Ce départ est déjà annulé");
  if (Date.parse(t.departs_at) <= Date.now()) throw new HttpError(409, "Le départ a déjà eu lieu : il ne peut plus être annulé (contactez le support)");
  const note = reason.trim().slice(0, 300);
  await q`UPDATE transport_trips SET status = 'cancelled', cancelled_at = now(), cancel_reason = ${note || null}, updated_at = now() WHERE id = ${tripId} AND status <> 'cancelled'`;
  await q`UPDATE transport_orders SET status = 'cancelled' WHERE trip_id = ${tripId} AND status = 'pending'`;
  const paid = await q<{ id: string; total: number }>`SELECT id::text AS id, total_usd_cents AS total FROM transport_orders WHERE trip_id = ${tripId} AND status = 'paid'`;
  let orders = 0, cents = 0;
  for (const o of paid) {
    if (await refundTransportOrder(o.id, "trip_cancelled", true)) {
      orders++; cents += o.total;
      await notifyTravelBuyer(o.id, "trip", note || null);
    }
  }
  await audit(actor, "transport.trip.cancelled", "transport_trip", tripId, { orders, cents });
  return { orders, cents };
}

/** L'acheteur peut-il encore annuler ? (réglage en heures avant le départ, le même que pour les billets d'événement) */
export function canSelfRefundTrip(departsAt: string | Date, windowHours: number, tripStatus: string): boolean {
  if (windowHours <= 0 || tripStatus === "cancelled") return false;
  return new Date(departsAt).getTime() - windowHours * 3600_000 > Date.now();
}

/** Annulation par l'acheteur, avant la date limite et tant qu'aucun passager n'est embarqué. */
export async function buyerRefundTransport(orderId: string, userId: string): Promise<void> {
  const o = (await q<{ buyer_id: string; status: string; departs_at: string; trip_status: string; boarded: number }>`
    SELECT o.buyer_id::text AS buyer_id, o.status, t.departs_at::text AS departs_at, t.status AS trip_status,
           (SELECT count(*)::int FROM transport_tickets WHERE order_id = o.id AND status = 'boarded') AS boarded
    FROM transport_orders o JOIN transport_trips t ON t.id = o.trip_id WHERE o.id = ${orderId}`)[0];
  if (!o || o.buyer_id !== userId) throw new HttpError(404, "Commande introuvable");
  if (o.status === "refunded") throw new HttpError(409, "Cette commande est déjà remboursée");
  if (o.status !== "paid") throw new HttpError(409, "Cette commande n'est pas payée");
  if (o.boarded > 0) throw new HttpError(409, "Un passager est déjà embarqué : remboursement impossible");
  const hours = (await getSettings()).refunds.windowHours;
  if (!canSelfRefundTrip(o.departs_at, hours, o.trip_status)) {
    throw new HttpError(409, hours > 0 ? `Le remboursement n'est possible que jusqu'à ${hours} h avant le départ` : "Le remboursement en ligne n'est pas activé : contactez le support");
  }
  if (!(await refundTransportOrder(orderId, "buyer_request", false))) throw new HttpError(409, "Remboursement impossible");
  await audit(userId, "transport_order.refunded", "transport_order", orderId);
  await notifyTravelBuyer(orderId, "buyer", null);
}
