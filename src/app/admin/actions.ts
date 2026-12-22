"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin";
import { esc, layout, sendEmail } from "@/lib/email";
import { makeT, toLang, type Lang } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { q } from "@/lib/db";
import { isUuid } from "@/lib/invitations";
import { settleOrder, type OrderRow } from "@/lib/orders";
import { deletePhotos } from "@/lib/purge";
import { audit } from "@/lib/security";
import { TIERS } from "@/lib/catalog";
import { insertPayout, organizerBalance } from "@/lib/payouts";
import { cancelEvent, RefundError } from "@/lib/refunds";
import { defaultSettings, getSettings, saveSettings } from "@/lib/settings";

function id(fd: FormData, key: string, t: Awaited<ReturnType<typeof getT>>): string {
  const v = String(fd.get(key) ?? "");
  if (!isUuid(v)) throw new Error(t("Identifiant invalide", "Invalid identifier"));
  return v;
}

export async function moderateInvitation(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const invId = id(fd, "invitationId", t);
  const action = String(fd.get("action") ?? "");

  if (action === "suspend") {
    await q`UPDATE invitations SET status = 'suspended', updated_at = now() WHERE id = ${invId} AND status IN ('draft','published')`;
    await q`UPDATE abuse_reports SET status = 'reviewed' WHERE invitation_id = ${invId} AND status = 'open'`;
  } else if (action === "restore") {
    await q`UPDATE invitations SET status = CASE WHEN published_at IS NOT NULL THEN 'published' ELSE 'draft' END, updated_at = now()
            WHERE id = ${invId} AND status = 'suspended'`;
  } else if (action === "dismiss") {
    await q`UPDATE abuse_reports SET status = 'dismissed' WHERE invitation_id = ${invId} AND status = 'open'`;
  } else if (action === "delete") {
    await deletePhotos(invId);
    await q`DELETE FROM invitations WHERE id = ${invId}`;
  } else {
    throw new Error(t("Action inconnue", "Unknown action"));
  }
  await audit(admin.id, `admin.invitation.${action}`, "invitation", invId);
  revalidatePath("/admin", "layout");
}

export async function updateUser(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const userId = id(fd, "userId", t);
  const action = String(fd.get("action") ?? "");
  if (userId === admin.id) throw new Error(t("Vous ne pouvez pas modifier votre propre compte ici", "You cannot modify your own account here"));

  if (action === "make_admin") await q`UPDATE users SET role = 'admin' WHERE id = ${userId}`;
  else if (action === "remove_admin") await q`UPDATE users SET role = 'customer' WHERE id = ${userId}`;
  else if (action === "disable") await q`UPDATE users SET disabled_at = now() WHERE id = ${userId} AND role = 'customer'`;
  else if (action === "enable") await q`UPDATE users SET disabled_at = NULL WHERE id = ${userId}`;
  else throw new Error(t("Action inconnue", "Unknown action"));
  await audit(admin.id, `admin.user.${action}`, "user", userId);
  revalidatePath("/admin/utilisateurs");
}

export async function updateOrder(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const orderId = id(fd, "orderId", t);
  const action = String(fd.get("action") ?? "");

  if (action === "check") {
    // Réconciliation avec FlexPay : c'est lui qui fait foi, jamais un simple clic.
    const rows = await q<OrderRow>`
      SELECT id, user_id, reference, flexpay_order_number, amount, currency, status, created_at FROM orders WHERE id = ${orderId}`;
    if (rows[0]) await settleOrder(rows[0]);
  } else if (action === "refund") {
    // Le remboursement lui-même se fait chez le prestataire ; ici on le consigne et on retire l'invitation.
    const done = await q<{ reference: string; email: string; name: string; lang: string | null }>`
      UPDATE orders o SET status = 'refunded' FROM users u
      WHERE o.id = ${orderId} AND o.status = 'paid' AND u.id = o.user_id
      RETURNING o.reference, u.email, u.name, u.lang`;
    if (done[0]) {
      // E-mail au client : dans sa langue (repli français).
      const lang: Lang = toLang(done[0].lang);
      const tc = makeT(lang);
      await sendEmail(
        done[0].email,
        tc("Votre remboursement", "Your refund"),
        layout(
          tc("Remboursement", "Refund"),
          tc(
            `<p>Bonjour ${esc(done[0].name)}, votre commande <strong>${esc(done[0].reference)}</strong> est remboursée. Le délai d'arrivée dépend de votre opérateur ou de votre banque.</p>`,
            `<p>Hello ${esc(done[0].name)}, your order <strong>${esc(done[0].reference)}</strong> has been refunded. How long it takes to arrive depends on your operator or your bank.</p>`,
          ),
          lang,
        ),
      ).catch(() => undefined);
    }
    await q`UPDATE invitations SET status = 'suspended', updated_at = now() WHERE order_id = ${orderId} AND status IN ('draft','published')`;
  } else {
    throw new Error(t("Action inconnue", "Unknown action"));
  }
  await audit(admin.id, `admin.order.${action}`, "order", orderId);
  revalidatePath("/admin", "layout");
}

/** Supprime les brouillons jamais publiés et inactifs depuis 180 jours (avec leurs photos). */
export async function purgeStaleDrafts() {
  const admin = await requireAdmin();
  const rows = await q<{ id: string }>`
    SELECT id FROM invitations WHERE status = 'draft' AND published_at IS NULL AND updated_at < now() - interval '180 days' LIMIT 100`;
  for (const r of rows) {
    await deletePhotos(r.id);
    await q`DELETE FROM invitations WHERE id = ${r.id}`;
  }
  await audit(admin.id, "admin.purge_stale_drafts", undefined, undefined, { count: rows.length });
  revalidatePath("/admin/systeme");
}

/* ───────── Réglages (prix, formules, boissons, sections) ───────── */

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", ".").trim());
const cents = (v: FormDataEntryValue | null) => Math.round(num(v) * 100);

export async function updateSettings(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const section = String(fd.get("section") ?? "");
  const next = structuredClone(await getSettings());

  if (section === "prix") {
    for (const id of Object.keys(next.prices)) {
      for (const tier of TIERS) {
        const c = cents(fd.get(`price:${id}:${tier}`));
        if (!Number.isFinite(c) || c < 100) throw new Error(t(`Prix invalide (${id}, ${tier}) : minimum 1 $`, `Invalid price (${id}, ${tier}): minimum $1`));
        next.prices[id]![tier] = c;
      }
      const extra = cents(fd.get(`extra:${id}`));
      if (!Number.isFinite(extra) || extra < 0) throw new Error(t(`Supplément invalide (${id})`, `Invalid surcharge (${id})`));
      next.prices[id]!.extraGuestCents = extra;
    }
    const limits = String(fd.get("guestLimits") ?? "").split(/[\s,;]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (limits.length === 0) throw new Error(t("Indiquez au moins un palier d'invités", "Enter at least one guest tier"));
    next.guestLimits = limits;
  } else if (section === "formules") {
    for (const tier of TIERS) {
      next.tiers[tier].maxPhotos = num(fd.get(`photos:${tier}`));
      next.tiers[tier].maxProgram = num(fd.get(`program:${tier}`));
    }
  } else if (section === "boissons") {
    next.drinks.presets = String(fd.get("presets") ?? "").split("\n");
    next.drinks.max = num(fd.get("max"));
    const checked = next.drinks.presets.map((p) => p.trim()).filter((p) => fd.get(`default:${p}`) === "on");
    // Plus de boissons cochées que le maximum : on le dit au lieu d'en perdre en silence.
    if (checked.length > Math.min(20, Math.max(1, next.drinks.max || 1))) redirect("/admin/reglages?erreur=boissons-max");
    next.drinks.defaults = checked;
  } else if (section === "invites") {
    next.sections.guestbook = fd.get("guestbook") === "on";
    next.sections.map = fd.get("map") === "on";
    next.sections.drinks = fd.get("drinks") === "on";
    const grace = num(fd.get("grace"));
    if (!Number.isFinite(grace) || grace < 0 || grace > 60) throw new Error(t("Délai invalide (0 à 60 jours)", "Invalid delay (0 to 60 days)"));
    next.retention = { graceDays: Math.round(grace) };
  } else if (section === "billetterie") {
    const pct = Number(String(fd.get("percent") ?? "").replace(",", "."));
    const fixed = cents(fd.get("fixed"));
    const cap = cents(fd.get("cap"));
    if (!Number.isFinite(pct) || pct < 0 || pct > 30) throw new Error(t("Pourcentage invalide (0 à 30)", "Invalid percentage (0 to 30)"));
    if (!Number.isFinite(fixed) || fixed < 0 || fixed > 500) throw new Error(t("Montant fixe invalide (0 à 5 $)", "Invalid fixed amount (0 to $5)"));
    if (!Number.isFinite(cap) || cap < 0 || cap > 5000) throw new Error(t("Plafond invalide (0 à 50 $)", "Invalid cap (0 to $50)"));
    next.ticketing = { percentBps: Math.round(pct * 100), fixedCents: fixed, capCents: cap };
    const delay = num(fd.get("delay"));
    if (!Number.isFinite(delay) || delay < 0 || delay > 30) throw new Error(t("Délai invalide (0 à 30 jours)", "Invalid delay (0 to 30 days)"));
    next.payouts = { delayDays: Math.round(delay) };
    const win = num(fd.get("refundHours"));
    if (!Number.isFinite(win) || win < 0 || win > 720) throw new Error(t("Délai de remboursement invalide (0 à 720 h)", "Invalid refund window (0 to 720 h)"));
    next.refunds = { windowHours: Math.round(win) };
  } else if (section === "transport") {
    const pct = Number(String(fd.get("tpercent") ?? "").replace(",", "."));
    const fixed = cents(fd.get("tfixed"));
    const cap = cents(fd.get("tcap"));
    if (!Number.isFinite(pct) || pct < 0 || pct > 30) throw new Error(t("Pourcentage invalide (0 à 30)", "Invalid percentage (0 to 30)"));
    if (!Number.isFinite(fixed) || fixed < 0 || fixed > 500) throw new Error(t("Montant fixe invalide (0 à 5 $)", "Invalid fixed amount (0 to $5)"));
    if (!Number.isFinite(cap) || cap < 0 || cap > 5000) throw new Error(t("Plafond invalide (0 à 50 $)", "Invalid cap (0 to $50)"));
    next.transport = { percentBps: Math.round(pct * 100), fixedCents: fixed, capCents: cap };
  } else if (section === "reset") {
    const fresh = defaultSettings();
    fresh.samples = (await getSettings()).samples; // les photos d'exemple ont leur propre page
    await saveSettings(fresh, admin.id);
    await audit(admin.id, "admin.settings.reset", "settings", "app");
    revalidatePath("/", "layout");
    redirect("/admin/reglages?saved=reset");
  } else {
    throw new Error(t("Section inconnue", "Unknown section"));
  }

  await saveSettings(next, admin.id);
  await audit(admin.id, `admin.settings.${section}`, "settings", "app");
  revalidatePath("/", "layout");
  redirect(`/admin/reglages?saved=${section}`);
}

/** Suspend (annule) ou remet en vente un événement de la billetterie. Les billets déjà vendus restent valables pour l'acheteur. */
export async function moderateEvent(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const eventId = id(fd, "eventId", t);
  const action = String(fd.get("action") ?? "");
  if (action === "suspend") await q`UPDATE events SET status = 'cancelled', updated_at = now() WHERE id = ${eventId}`;
  else if (action === "restore") await q`UPDATE events SET status = 'published', updated_at = now() WHERE id = ${eventId} AND cover_url IS NOT NULL AND cancelled_at IS NULL`;
  else throw new Error(t("Action inconnue", "Unknown action"));
  await audit(admin.id, `admin.event.${action}`, "event", eventId);
  revalidatePath("/admin/evenements");
  revalidatePath("/evenements");
}

/** Annule un événement (avant son début) et rembourse tous les acheteurs. */
export async function adminCancelEvent(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const eventId = id(fd, "eventId", t);
  try {
    await cancelEvent(eventId, String(fd.get("reason") ?? "Annulé par Aliko Event"), admin.id);
  } catch (e) {
    if (e instanceof RefundError) throw new Error(e.message);
    throw e;
  }
  revalidatePath("/admin/evenements");
  revalidatePath("/admin/remboursements");
  revalidatePath("/evenements");
}

/** Consigne qu'un remboursement a bien été rendu à l'acheteur (le virement se fait chez l'opérateur / FlexPay). */
export async function markRefundDone(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const orderId = id(fd, "orderId", t);
  const note = String(fd.get("note") ?? "").trim().slice(0, 200) || null;
  await q`UPDATE ticket_orders SET refund_done_at = now(), refund_note = ${note} WHERE id = ${orderId} AND status = 'refunded' AND refund_done_at IS NULL`;
  await audit(admin.id, "admin.refund.done", "ticket_order", orderId);
  revalidatePath("/admin/remboursements");
  revalidatePath("/admin");
}

/** Consigne un versement fait à un organisateur (le virement lui-même se fait chez l'opérateur). Jamais plus que le solde disponible. */
export async function recordPayout(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const organizerId = id(fd, "organizerId", t);
  const amount = cents(fd.get("amount"));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error(t("Montant invalide", "Invalid amount"));
  const bal = await organizerBalance(organizerId);
  if (amount > bal.due) throw new Error(t(`Montant supérieur au solde à verser (${(bal.due / 100).toFixed(2)} $)`, `Amount above the balance due ($${(bal.due / 100).toFixed(2)})`));
  const info = (await q<{ operator: string; phone: string; holder_name: string; email: string; name: string }>`
    SELECT i.operator, i.phone, i.holder_name, u.email, u.name FROM users u LEFT JOIN organizer_payout_info i ON i.user_id = u.id WHERE u.id = ${organizerId}`)[0];
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 80) || null;
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  const ok = await insertPayout({ organizerId, amount, operator: info?.operator ?? null, destination: info?.phone ?? null, reference, note, createdBy: admin.id });
  if (!ok) throw new Error(t("Versement refusé : le solde a changé (déjà versé ?). Actualisez la page.", "Payout refused: the balance changed (already paid?). Refresh the page."));
  await audit(admin.id, "admin.payout.record", "user", organizerId, { amount });
  if (info?.email) {
    await sendEmail(
      info.email,
      "Votre reversement Aliko Event",
      layout("Reversement effectué", `<p>Bonjour ${esc(info.name)}, nous venons de vous verser <strong>${(amount / 100).toFixed(2)} $</strong> pour vos ventes de billets${reference ? ` (réf. ${esc(reference)})` : ""}. Le délai d'arrivée dépend de votre opérateur.</p>`, "fr"),
    ).catch(() => undefined);
  }
  revalidatePath("/admin/versements");
  revalidatePath("/organisateur/versements");
}
