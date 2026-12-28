/**
 * Champs propres à la catégorie d'un événement (stockés dans events.details).
 * Fête : programme, portes, tenue. Conférence : intervenants, programme. Formation : formateur, durée, frais d'inscription et de formation.
 * Seules les clés connues sont gardées, pour ne jamais enregistrer n'importe quoi.
 */
export const DETAIL_KEYS = [
  "lineup", "doors", "dressCode", "minAge",
  "speakers", "program", "meals", "certificate",
  "trainer", "duration", "endDate", "level", "prerequisites", "material",
  "registrationUsdCents", "tuitionUsdCents", "tuitionMode",
  "refund",
] as const;

export type DetailKey = (typeof DETAIL_KEYS)[number];
export type EventDetails = Partial<Record<DetailKey, string | number | boolean>>;

export function cleanDetails(raw: unknown): EventDetails {
  const out: EventDetails = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of DETAIL_KEYS) {
    const v = (raw as Record<string, unknown>)[k];
    if (typeof v === "string") {
      const s = v.trim().slice(0, 600);
      if (s) out[k] = s;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[k] = Math.max(0, Math.min(10_000_000, Math.round(v)));
    } else if (v === true) {
      out[k] = true;
    }
  }
  if (out.refund !== "none") delete out.refund; // seule valeur utile : « none » (billets non remboursables par l'acheteur)
  if (out.tuitionMode !== "online" && out.tuitionMode !== "onsite") delete out.tuitionMode;
  return out;
}
