import { getSql, q } from "./db";
import { button, esc, layout, sendEmail } from "./email";
import { isLang, makeT } from "./i18n";
import { formatUsdCents } from "./money";
import { audit } from "./security";
import { getSettings } from "./settings";
import { appUrl } from "./utils";

// Remboursement = commande « refunded » + billets « void » (le scan les refuse). Le renvoi de l'argent
// à l'acheteur se fait ensuite (FlexPay / à la main) et se consigne dans l'admin (refund_done_at).
// La commission est rendue avec le billet : l'organisateur ne touche rien sur une commande remboursée.

export class RefundError extends Error {}

/** Rembourse une commande payée. `force` : annulation d'événement (billets déjà utilisés inclus). */
export async function refundOrder(orderId: string, reason: string, force: boolean): Promise<boolean> {
  const sql = getSql();
  const res = await sql.transaction([
    sql`UPDATE tickets SET status = 'void'
        WHERE order_id = ${orderId} AND status <> 'void'
          AND EXISTS (SELECT 1 FROM ticket_orders WHERE id = ${orderId} AND status = 'paid')
          AND (${force}::boolean OR NOT EXISTS (SELECT 1 FROM tickets WHERE order_id = ${orderId} AND status = 'used'))`,
    sql`UPDATE ticket_orders SET status = 'refunded', refunded_at = now(), refund_reason = ${reason},
          refund_done_at = CASE WHEN total_usd_cents = 0 THEN now() ELSE NULL END
        WHERE id = ${orderId} AND status = 'paid'
          AND (${force}::boolean OR NOT EXISTS (SELECT 1 FROM tickets WHERE order_id = ${orderId} AND status = 'used'))
        RETURNING id`,
  ]);
  return Array.isArray(res[1]) && res[1].length > 0;
}

async function notifyBuyer(orderId: string, kind: "event" | "buyer") {
  try {
    const r = (await q<{ email: string; name: string; lang: string | null; title: string; total: number; reference: string; reason: string | null }>`
      SELECT u.email, u.name, u.lang, e.title, o.total_usd_cents AS total, o.reference, e.cancel_reason AS reason
      FROM ticket_orders o JOIN users u ON u.id = o.buyer_id JOIN events e ON e.id = o.event_id WHERE o.id = ${orderId}`)[0];
    if (!r) return;
    const lang = isLang(r.lang) ? r.lang : "fr";
    const t = makeT(lang);
    const name = esc(r.name.replace(/[<>&"']/g, ""));
    const money = r.total > 0 ? formatUsdCents(r.total) : "";
    const intro = kind === "event"
      ? t(`L'événement « ${esc(r.title)} » a été annulé par l'organisateur.${r.reason ? ` Motif : ${esc(r.reason)}.` : ""}`, `The event “${esc(r.title)}” was cancelled by the organizer.${r.reason ? ` Reason: ${esc(r.reason)}.` : ""}`)
      : t(`Votre demande est prise en compte : vos billets pour « ${esc(r.title)} » sont annulés.`, `Your request is confirmed: your tickets for “${esc(r.title)}” are cancelled.`);
    const refund = r.total > 0
      ? t(`Vous serez remboursé de <strong>${money}</strong> (réf. ${esc(r.reference)}). Nous vous contactons si une information est nécessaire pour vous rembourser.`, `You will be refunded <strong>${money}</strong> (ref. ${esc(r.reference)}). We will contact you if we need more information to refund you.`)
      : "";
    await sendEmail(r.email, t("Billets annulés et remboursement", "Tickets cancelled and refund"),
      layout(t("Billets annulés", "Tickets cancelled"), `<p>${t("Bonjour", "Hello")} ${name},</p><p>${intro}</p><p>${refund}</p>${button(`${appUrl()}/billets`, t("Mes billets", "My tickets"))}`, lang));
  } catch (e) {
    console.error("[refund-email]", e);
  }
}

/** Annule un événement : il n'est plus en vente, toutes les commandes sont remboursées, les acheteurs prévenus. */
export async function cancelEvent(eventId: string, reason: string, actor: string): Promise<{ orders: number; cents: number }> {
  const ev = (await q<{ starts_at: string; cancelled_at: string | null }>`SELECT starts_at::text AS starts_at, cancelled_at::text AS cancelled_at FROM events WHERE id = ${eventId}`)[0];
  if (!ev) throw new RefundError("Événement introuvable");
  if (ev.cancelled_at) throw new RefundError("Cet événement est déjà annulé");
  if (new Date(ev.starts_at).getTime() <= Date.now()) throw new RefundError("L'événement a déjà commencé : il ne peut plus être annulé (contactez le support)");
  const note = reason.trim().slice(0, 300);
  await q`UPDATE events SET status = 'cancelled', cancelled_at = now(), cancel_reason = ${note || null}, updated_at = now() WHERE id = ${eventId} AND cancelled_at IS NULL`;
  await q`UPDATE ticket_orders SET status = 'cancelled' WHERE event_id = ${eventId} AND status = 'pending'`;
  const paid = await q<{ id: string; total: number }>`SELECT id::text AS id, total_usd_cents AS total FROM ticket_orders WHERE event_id = ${eventId} AND status = 'paid'`;
  let orders = 0, cents = 0;
  for (const o of paid) {
    if (await refundOrder(o.id, "event_cancelled", true)) {
      orders++; cents += o.total;
      await notifyBuyer(o.id, "event");
    }
  }
  await audit(actor, "event.cancelled", "event", eventId);
  return { orders, cents };
}

/** Peut-il encore annuler ses billets lui-même ? (réglage en heures avant l'événement) */
export function canSelfRefund(startsAt: string | Date, windowHours: number, eventStatus: string): boolean {
  if (windowHours <= 0 || eventStatus === "cancelled") return false;
  return new Date(startsAt).getTime() - windowHours * 3600_000 > Date.now();
}

/** Annulation par l'acheteur lui-même, avant la date limite et tant qu'aucun billet n'a servi. */
export async function buyerRefund(orderId: string, userId: string): Promise<void> {
  const o = (await q<{ buyer_id: string; status: string; starts_at: string; event_status: string; used: number; policy: string | null }>`
    SELECT o.buyer_id::text AS buyer_id, o.status, e.starts_at::text AS starts_at, e.status AS event_status, e.details->>'refund' AS policy,
           (SELECT count(*)::int FROM tickets WHERE order_id = o.id AND status = 'used') AS used
    FROM ticket_orders o JOIN events e ON e.id = o.event_id WHERE o.id = ${orderId}`)[0];
  if (!o || o.buyer_id !== userId) throw new RefundError("Commande introuvable");
  if (o.status === "refunded") throw new RefundError("Cette commande est déjà remboursée");
  if (o.status !== "paid") throw new RefundError("Cette commande n'est pas payée");
  if (o.used > 0) throw new RefundError("Un billet a déjà été utilisé : remboursement impossible");
  // Certains organisateurs (formations surtout) rendent les frais d'inscription non remboursables ; seule l'annulation de l'événement rembourse alors.
  if (o.policy === "none" && o.event_status !== "cancelled") throw new RefundError("Les billets de cet événement ne sont pas remboursables : seule l'annulation de l'événement par l'organisateur donne droit à un remboursement");
  const hours = (await getSettings()).refunds.windowHours;
  if (!canSelfRefund(o.starts_at, hours, o.event_status)) {
    throw new RefundError(hours > 0 ? `Le remboursement n'est possible que jusqu'à ${hours} h avant l'événement` : "Le remboursement en ligne n'est pas activé : contactez le support");
  }
  if (!(await refundOrder(orderId, "buyer_request", false))) throw new RefundError("Remboursement impossible");
  await audit(userId, "ticket_order.refunded", "ticket_order", orderId);
  await notifyBuyer(orderId, "buyer");
}

/** Prévient les acheteurs quand la date ou le lieu d'un événement change après des ventes. */
export async function notifyEventChanged(eventId: string, changed: string[]): Promise<void> {
  try {
    const ev = (await q<{ title: string; slug: string; starts_at: string; venue: string; city: string }>`SELECT title, slug, starts_at::text AS starts_at, venue, city FROM events WHERE id = ${eventId}`)[0];
    if (!ev) return;
    const hours = (await getSettings()).refunds.windowHours;
    const buyers = await q<{ email: string; name: string; lang: string | null }>`
      SELECT DISTINCT u.email, u.name, u.lang FROM tickets k JOIN users u ON u.id = k.buyer_id
      WHERE k.event_id = ${eventId} AND k.status = 'valid' LIMIT 1000`;
    const when = new Date(ev.starts_at).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Lubumbashi" });
    const where = [ev.venue, ev.city].filter(Boolean).join(", ");
    for (const b of buyers) {
      const lang = isLang(b.lang) ? b.lang : "fr";
      const t = makeT(lang);
      const name = esc(b.name.replace(/[<>&"']/g, ""));
      const can = hours > 0 ? t(` Si ce changement ne vous convient pas, vous pouvez annuler vos billets et être remboursé depuis « Mes billets » jusqu'à ${hours} h avant l'événement.`, ` If this change does not suit you, you can cancel your tickets and get a refund from “My tickets” up to ${hours} h before the event.`) : "";
      await sendEmail(b.email, t(`Changement pour « ${ev.title} »`, `Change for “${ev.title}”`),
        layout(t("Événement modifié", "Event updated"),
          `<p>${t("Bonjour", "Hello")} ${name},</p><p>${t(`L'organisateur a modifié : ${changed.join(", ")}. Nouvelles informations pour « ${esc(ev.title)} » :`, `The organizer changed: ${changed.join(", ")}. Updated details for “${esc(ev.title)}”:`)}</p><p><strong>${esc(when)}</strong>${where ? `<br>${esc(where)}` : ""}</p><p>${t("Vos billets restent valables.", "Your tickets remain valid.")}${can}</p>${button(`${appUrl()}/billets`, t("Mes billets", "My tickets"))}`, lang));
    }
  } catch (e) {
    console.error("[event-change-email]", e);
  }
}
