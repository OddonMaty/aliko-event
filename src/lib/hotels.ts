import { esc, layout, sendEmail, button } from "@/lib/email";
import { q } from "@/lib/db";
import { makeT, toLang, type Lang } from "@/lib/i18n";
import { appUrl } from "@/lib/utils";

export const MAX_HOTEL_PHOTOS = 8;
export const MAX_NIGHTS = 60;

export const AMENITIES = [
  "Wi-Fi", "Climatisation", "Parking", "Piscine", "Petit-déjeuner", "Restaurant", "Groupe électrogène", "Navette aéroport", "Sécurité 24h/24", "Salle de conférence",
] as const;

export const BOOKING_STATUS: Record<string, { fr: string; en: string }> = {
  pending: { fr: "En attente de confirmation", en: "Awaiting confirmation" },
  confirmed: { fr: "Confirmée", en: "Confirmed" },
  declined: { fr: "Refusée", en: "Declined" },
  cancelled: { fr: "Annulée", en: "Cancelled" },
};

export interface HotelRow {
  id: string; name: string; city: string; address: string; description: string; stars: number;
  phone: string; whatsapp: string; email: string; amenities: string[]; photos: string[]; published: boolean;
}
export interface RoomRow { id: string; hotel_id: string; name: string; description: string; price_usd_cents: number; capacity: number }

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Nombre de nuits entre deux dates « AAAA-MM-JJ » (UTC, sans décalage horaire). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Numéro WhatsApp → lien wa.me (chiffres uniquement). */
export function waLink(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  return d.length >= 8 ? `https://wa.me/${d}` : null;
}

export async function listHotels(city?: string): Promise<(HotelRow & { from: number | null })[]> {
  return q<HotelRow & { from: number | null }>`
    SELECT h.id::text AS id, h.name, h.city, h.address, h.description, h.stars, h.phone, h.whatsapp, h.email, h.amenities, h.photos, h.published,
      (SELECT min(price_usd_cents) FROM hotel_rooms r WHERE r.hotel_id = h.id)::int AS "from"
    FROM hotels h WHERE h.published AND (${city ?? ""} = '' OR lower(h.city) = lower(${city ?? ""}))
    ORDER BY h.stars DESC, h.name LIMIT 200`;
}

/** Prévient tous les administrateurs (e-mail) ; n'échoue jamais. */
export async function emailAdmins(subject: string, bodyHtml: string) {
  try {
    const admins = await q<{ email: string }>`SELECT email FROM users WHERE role = 'admin' AND disabled_at IS NULL`;
    const html = layout(subject, `${bodyHtml}${button(`${appUrl()}/admin/reservations-hotel`, "Ouvrir les réservations")}`, "fr");
    await Promise.all(admins.map((a) => sendEmail(a.email, subject, html)));
  } catch (e) {
    console.error("[hotels] e-mail admin", e);
  }
}

/** Prévient les gestionnaires d'un hôtel (e-mail, rôle hotelier) ; n'échoue jamais. */
export async function emailHoteliers(hotelId: string, subject: string, bodyHtml: string) {
  try {
    const rows = await q<{ email: string }>`
      SELECT u.email FROM user_roles r JOIN users u ON u.id = r.user_id
      WHERE r.role = 'hotelier' AND r.scope_id = ${hotelId} AND u.disabled_at IS NULL`;
    if (rows.length === 0) return;
    const html = layout(subject, `${bodyHtml}<p>Ouvrez l'app Aliko Event : Créer &gt; Mon hôtel.</p>`, "fr");
    await Promise.all(rows.map((a) => sendEmail(a.email, subject, html)));
  } catch (e) {
    console.error("[hotels] e-mail hôtelier", e);
  }
}

/** Informe le client de la décision (confirmation ou refus) ; n'échoue jamais. */
export async function emailGuestDecision(bookingId: string) {
  try {
    const r = await q<{ email: string; lang: string | null; guest_name: string; status: string; admin_note: string; reference: string; hotel: string; check_in: string; check_out: string; phone: string; address: string; hphone: string }>`
      SELECT u.email, u.lang, b.guest_name, b.status, b.admin_note, b.reference, h.name AS hotel, b.check_in::text AS check_in, b.check_out::text AS check_out, b.phone,
             h.address, '' AS hphone
      FROM hotel_bookings b JOIN users u ON u.id = b.user_id JOIN hotels h ON h.id = b.hotel_id WHERE b.id = ${bookingId}`;
    const b = r[0];
    if (!b || (b.status !== "confirmed" && b.status !== "declined")) return;
    const lang: Lang = toLang(b.lang);
    const t = makeT(lang);
    const ok = b.status === "confirmed";
    const title = ok ? t("Réservation confirmée", "Booking confirmed") : t("Réservation non disponible", "Booking unavailable");
    const intro = ok
      ? t(`Bonne nouvelle ${esc(b.guest_name)} : l'hôtel ${esc(b.hotel)} a confirmé votre séjour du ${b.check_in} au ${b.check_out}. Le paiement se fait directement à l'hôtel.`, `Good news ${esc(b.guest_name)}: ${esc(b.hotel)} confirmed your stay from ${b.check_in} to ${b.check_out}. You pay directly at the hotel.`)
      : t(`Bonjour ${esc(b.guest_name)}, nous n'avons pas pu confirmer votre demande pour ${esc(b.hotel)} (${b.check_in} → ${b.check_out}).`, `Hello ${esc(b.guest_name)}, we could not confirm your request for ${esc(b.hotel)} (${b.check_in} → ${b.check_out}).`);
    const note = b.admin_note ? `<p>${esc(b.admin_note)}</p>` : "";
    const where = ok ? `<p>${esc(b.address)}<br/>${t("Réf.", "Ref.")} ${esc(b.reference)}</p>` : "";
    await sendEmail(b.email, title, layout(title, `<p>${intro}</p>${note}${where}${button(`${appUrl()}/hotels/reservations`, t("Mes réservations", "My bookings"))}`, lang));
  } catch (e) {
    console.error("[hotels] e-mail client", e);
  }
}
