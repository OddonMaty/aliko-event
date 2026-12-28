/** Langue d'affichage des dates, heures et nombres : suit la langue choisie dans l'app (mise à jour par I18nProvider). */
let cur: "fr" | "en" | "sw" = "fr";

export const setDateLang = (l: string) => { cur = l === "en" || l === "sw" ? l : "fr"; };
export const dateLang = () => cur;

/** Code de langue pour toLocaleDateString / toLocaleTimeString / toLocaleString. */
export const dateLocale = () => (cur === "en" ? "en-GB" : cur === "sw" ? "sw-KE" : "fr-FR");

const MONTHS = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  sw: ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ago", "Sep", "Okt", "Nov", "Des"],
} as const;

/** Nom court du mois (1 à 12) dans la langue de l'app. */
export const monthShort = (m: number) => MONTHS[cur][m - 1] ?? "";

/** « Date à définir » dans la langue de l'app. */
export const dateTbd = () => (cur === "en" ? "Date to be announced" : cur === "sw" ? "Tarehe itatangazwa" : "Date à définir");
