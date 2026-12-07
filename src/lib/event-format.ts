export const EVENT_KIND_LABELS: Record<string, string> = {
  concert: "Concert", soiree: "Soirée", festival: "Festival", conference: "Conférence", formation: "Formation / atelier", autre: "Autre", humour: "Humour et théâtre", sport: "Sport",
};
const TZ = "Africa/Lubumbashi";
export const fmtEventDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: TZ });
export const fmtEventDay = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: TZ });
