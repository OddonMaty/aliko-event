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
export const BIG_DELAY_MINUTES = 120;

/** Retard d'au moins 2 h : l'acheteur peut annuler jusqu'à l'heure de départ réelle, même après la date limite habituelle. */
export function canSelfRefundTrip(departsAt: string | Date, windowHours: number, tripStatus: string, delayMinutes = 0): boolean {
  if (tripStatus === "cancelled") return false;
  const dep = new Date(departsAt).getTime();
  if (delayMinutes >= BIG_DELAY_MINUTES && dep + delayMinutes * 60_000 > Date.now()) return true;
  if (windowHours <= 0) return false;
  return dep - windowHours * 3600_000 > Date.now();
}

/** Annulation par l'acheteur, avant la date limite et tant qu'aucun passager n'est embarqué. */
export async function buyerRefundTransport(orderId: string, userId: string): Promise<void> {
  const o = (await q<{ buyer_id: string; status: string; departs_at: string; trip_status: string; delay: number; boarded: number }>`
    SELECT o.buyer_id::text AS buyer_id, o.status, t.departs_at::text AS departs_at, t.status AS trip_status, t.delay_minutes AS delay,
           (SELECT count(*)::int FROM transport_tickets WHERE order_id = o.id AND status = 'boarded') AS boarded
    FROM transport_orders o JOIN transport_trips t ON t.id = o.trip_id WHERE o.id = ${orderId}`)[0];
  if (!o || o.buyer_id !== userId) throw new HttpError(404, "Commande introuvable");
  if (o.status === "refunded") throw new HttpError(409, "Cette commande est déjà remboursée");
  if (o.status !== "paid") throw new HttpError(409, "Cette commande n'est pas payée");
  if (o.boarded > 0) throw new HttpError(409, "Un passager est déjà embarqué : remboursement impossible");
  const hours = (await getSettings()).refunds.windowHours;
  if (!canSelfRefundTrip(o.departs_at, hours, o.trip_status, o.delay)) {
    throw new HttpError(409, hours > 0 ? `Le remboursement n'est possible que jusqu'à ${hours} h avant le départ` : "Le remboursement en ligne n'est pas activé : contactez le support");
  }
  if (!(await refundTransportOrder(orderId, "buyer_request", false))) throw new HttpError(409, "Remboursement impossible");
  await audit(userId, "transport_order.refunded", "transport_order", orderId);
  await notifyTravelBuyer(orderId, "buyer", null);
}

/** Annonce (ou lève) un retard : l'heure officielle ne change pas, le retard s'affiche partout et les voyageurs sont prévenus par e-mail. */
export async function announceDelay(tripId: string, minutes: number, note: string, actor: string): Promise<{ notified: number }> {
  const t = (await q<{ departs_at: string; status: string; delay: number }>`SELECT departs_at::text AS departs_at, status, delay_minutes AS delay FROM transport_trips WHERE id = ${tripId}`)[0];
  if (!t) throw new HttpError(404, "Départ introuvable");
  if (t.status !== "published") throw new HttpError(409, "Seul un départ en vente peut être retardé");
  if (Date.parse(t.departs_at) + t.delay * 60_000 < Date.now() - 6 * 3600_000) throw new HttpError(409, "Ce départ est déjà parti");
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) throw new HttpError(400, "Retard invalide (0 à 24 h)");
  const cleanNote = note.trim().slice(0, 200);
  await q`UPDATE transport_trips SET delay_minutes = ${minutes}::int, delay_note = ${minutes > 0 ? cleanNote || null : null}, delay_at = now(), updated_at = now() WHERE id = ${tripId}`;
  await audit(actor, "transport.trip.delay", "transport_trip", tripId, { minutes });
  const buyers = await q<{ email: string; name: string; lang: string | null; from_city: string; to_city: string; departs_at: string }>`
    SELECT DISTINCT ON (u.id) u.email, u.name, u.lang, t.from_city, t.to_city, t.departs_at::text AS departs_at
    FROM transport_tickets k JOIN users u ON u.id = k.buyer_id JOIN transport_trips t ON t.id = k.trip_id
    WHERE k.trip_id = ${tripId} AND k.status = 'valid'`;
  const hhmm = (iso: string, plus = 0) => new Date(Date.parse(iso) + plus * 60_000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });
  for (const b of buyers) {
    try {
      const lang = isLang(b.lang) ? b.lang : "fr";
      const tr = makeT(lang);
      const route = `${esc(b.from_city)} → ${esc(b.to_city)}`;
      const day = new Date(b.departs_at).toLocaleDateString("fr-FR", { dateStyle: "full", timeZone: "Africa/Lubumbashi" });
      const name = esc(b.name.replace(/[<>&"']/g, ""));
      const body = minutes > 0
        ? tr(`Le départ ${route} du ${esc(day)} (prévu à ${hhmm(b.departs_at)}) est retardé d'environ <strong>${minutes} minutes</strong> : nouveau départ vers <strong>${hhmm(b.departs_at, minutes)}</strong>.${cleanNote ? ` ${esc(cleanNote)}.` : ""}${minutes >= BIG_DELAY_MINUTES ? " Vous pouvez annuler vos billets et être remboursé depuis Mes Pass." : ""}`,
            `The ${route} trip on ${esc(day)} (scheduled ${hhmm(b.departs_at)}) is delayed by about <strong>${minutes} minutes</strong>: new departure around <strong>${hhmm(b.departs_at, minutes)}</strong>.${cleanNote ? ` ${esc(cleanNote)}.` : ""}${minutes >= BIG_DELAY_MINUTES ? " You can cancel your tickets and get a refund from My Passes." : ""}`)
        : tr(`Bonne nouvelle : le départ ${route} du ${esc(day)} est de nouveau prévu à l'heure initiale (${hhmm(b.departs_at)}).`, `Good news: the ${route} trip on ${esc(day)} is back on its original time (${hhmm(b.departs_at)}).`);
      await sendEmail(b.email, minutes > 0 ? tr("Retard sur votre voyage", "Delay on your trip") : tr("Votre voyage est à l'heure", "Your trip is on time"),
        layout(minutes > 0 ? tr("Retard annoncé", "Delay announced") : tr("Départ à l'heure", "Back on time"), `<p>${tr("Bonjour", "Hello")} ${name},</p><p>${body}</p>${button(appUrl(), "Aliko Event")}`, lang));
    } catch (e) {
      console.error("[transport-delay-email]", e);
    }
  }
  return { notified: buyers.length };
}
