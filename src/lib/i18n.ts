import { EN_DATA } from "@/lib/i18n-data";

/** Langues de la plateforme. Le français est la langue d'origine de tous les textes. */
export type Lang = "fr" | "en";
export const LANGS: readonly Lang[] = ["fr", "en"];
export const LANG_COOKIE = "aliko_lang";

export function isLang(v: unknown): v is Lang {
  return v === "fr" || v === "en";
}

/** Traducteur : t("texte français", "English text"). */
export type T = (fr: string, en: string) => string;

export function makeT(lang: Lang): T {
  return (fr, en) => (lang === "en" ? en : fr);
}

/** Paramètre régional pour Intl (dates, nombres). */
export function localeOf(lang: Lang): string {
  return lang === "en" ? "en-US" : "fr-FR";
}

/**
 * Traduction des textes « données » (noms de catégories, avantages des formules, exemples…) :
 * on cherche le texte français dans le dictionnaire anglais ; sans entrée, on garde le français.
 */
export function td(lang: Lang, fr: string): string {
  if (lang !== "en") return fr;
  return EN_DATA[fr] ?? fr;
}
