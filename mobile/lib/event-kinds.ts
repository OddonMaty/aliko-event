// Champs propres à chaque catégorie d'événement (fête, conférence, formation…). Les valeurs sont enregistrées dans events.details (voir src/lib/event-details.ts).
export type DetailType = "text" | "multiline" | "number" | "bool" | "time" | "date" | "level";
export interface DetailField { key: string; fr: string; en: string; type: DetailType; hintFr?: string; hintEn?: string }
export type Details = Record<string, string | number | boolean | undefined>;

const doors: DetailField = { key: "doors", fr: "Ouverture des portes", en: "Doors open", type: "time" };
const minAge: DetailField = { key: "minAge", fr: "Âge minimum", en: "Minimum age", type: "number", hintFr: "Laissez vide si tout public.", hintEn: "Leave empty if open to all." };
const certificate: DetailField = { key: "certificate", fr: "Attestation ou certificat délivré", en: "Certificate issued", type: "bool" };

export const KIND_FIELDS: Record<string, DetailField[]> = {
  concert: [
    { key: "lineup", fr: "Artistes à l'affiche", en: "Line-up", type: "multiline" }, doors, minAge,
  ],
  soiree: [
    { key: "lineup", fr: "DJ ou animation", en: "DJ or entertainment", type: "text" }, doors,
    { key: "dressCode", fr: "Tenue demandée", en: "Dress code", type: "text", hintFr: "Ex. Tenue de soirée, tout en blanc…", hintEn: "e.g. Formal, all white…" }, minAge,
  ],
  festival: [
    { key: "lineup", fr: "Programme et artistes", en: "Programme and artists", type: "multiline" }, doors, minAge,
  ],
  conference: [
    { key: "speakers", fr: "Intervenants", en: "Speakers", type: "multiline" },
    { key: "program", fr: "Thème et programme", en: "Theme and programme", type: "multiline" },
    { key: "meals", fr: "Pause café ou repas inclus", en: "Coffee break or meal included", type: "bool" },
    certificate,
  ],
  formation: [
    { key: "trainer", fr: "Formateur ou centre de formation", en: "Trainer or training centre", type: "text" },
    { key: "duration", fr: "Durée", en: "Duration", type: "text", hintFr: "Ex. 3 jours, 40 heures, 6 semaines.", hintEn: "e.g. 3 days, 40 hours, 6 weeks." },
    { key: "endDate", fr: "Date de fin", en: "End date", type: "date" },
    { key: "level", fr: "Niveau", en: "Level", type: "level" },
    { key: "prerequisites", fr: "Pré-requis", en: "Prerequisites", type: "text", hintFr: "Ce que le participant doit savoir ou avoir.", hintEn: "What the participant must know or have." },
    { key: "material", fr: "Matériel et supports", en: "Materials", type: "text", hintFr: "Fourni sur place ou à apporter.", hintEn: "Provided on site or to bring." },
    certificate,
  ],
  humour: [
    { key: "lineup", fr: "Humoristes ou troupe", en: "Performers or company", type: "multiline" }, doors, minAge,
  ],
  sport: [
    { key: "lineup", fr: "Équipes ou athlètes", en: "Teams or athletes", type: "text" }, doors,
  ],
  autre: [],
};

export const LEVELS: { id: string; fr: string; en: string }[] = [
  { id: "debutant", fr: "Débutant", en: "Beginner" },
  { id: "intermediaire", fr: "Intermédiaire", en: "Intermediate" },
  { id: "avance", fr: "Avancé", en: "Advanced" },
  { id: "tous", fr: "Tous niveaux", en: "All levels" },
];

type Tr = (fr: string, en?: string) => string;

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

/** Lignes d'information à afficher sur la fiche de l'événement (selon ce que l'organisateur a rempli). */
export function detailRows(kind: string, d: Details | undefined, tr: Tr, dateFmt: (iso: string) => string): { label: string; value: string }[] {
  if (!d) return [];
  const rows: { label: string; value: string }[] = [];
  for (const f of KIND_FIELDS[kind] ?? []) {
    const v = d[f.key];
    if (v === undefined || v === "" || v === false) continue;
    let value = String(v);
    if (f.type === "bool") value = tr("Oui", "Yes");
    else if (f.type === "level") { const l = LEVELS.find((x) => x.id === v); value = l ? tr(l.fr, l.en) : value; }
    else if (f.type === "date") value = dateFmt(String(v));
    else if (f.key === "minAge") value = `${v} ${tr("ans", "years")}`;
    rows.push({ label: tr(f.fr, f.en), value });
  }
  if (kind === "formation") {
    const reg = Number(d.registrationUsdCents ?? 0), tui = Number(d.tuitionUsdCents ?? 0);
    if (tui > 0) {
      rows.push({
        label: tr("Frais de formation", "Tuition fee"),
        value: d.tuitionMode === "online"
          ? `${money(tui)} — ${tr("payés en ligne avec l'inscription", "paid online with registration")}${reg > 0 ? ` (${tr("dont inscription", "incl. registration")} ${money(reg)})` : ""}`
          : `${money(tui)} — ${tr("à régler sur place", "payable on site")}`,
      });
    }
  }
  if (d.refund === "none") rows.push({ label: tr("Remboursement", "Refund"), value: tr("Billets non remboursables (sauf annulation par l'organisateur)", "Tickets non-refundable (unless the organizer cancels)") });
  return rows;
}
