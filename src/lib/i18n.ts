import { EN_DATA } from "@/lib/i18n-data";
import { SW_DATA, SW_DYN } from "@/lib/i18n-data/sw";

/** Langues de la plateforme. Le français est la langue d'origine de tous les textes. */
export type Lang = "fr" | "en" | "sw";
export const LANGS: readonly Lang[] = ["fr", "en", "sw"];
export const LANG_COOKIE = "aliko_lang";

export function isLang(v: unknown): v is Lang {
  return v === "fr" || v === "en" || v === "sw";
}

/** Langue enregistrée sur un compte (colonne users.lang), repli français. */
export function toLang(v: unknown): Lang {
  return isLang(v) ? v : "fr";
}

/** Traducteur : t("texte français", "English text"). En kiswahili : dictionnaire indexé par le texte français, repli français. */
export type T = (fr: string, en: string) => string;

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DYN = SW_DYN.map(([fr, sw]) => {
  const parts = fr.split(/⟦\d+⟧/);
  const order = [...fr.matchAll(/⟦(\d+)⟧/g)].map((m) => Number(m[1]));
  return { re: new RegExp("^" + parts.map(escRe).join("([\\s\\S]+?)") + "$"), order, sw };
}).sort((a, b) => b.re.source.length - a.re.source.length);
const swCache = new Map<string, string>();

/** Traduit un texte français en kiswahili (texte fixe, ou texte avec variables) ; sans entrée, garde le français. */
function toSw(fr: string): string {
  const hit = SW_DATA[fr];
  if (hit !== undefined) return hit;
  const c = swCache.get(fr);
  if (c !== undefined) return c;
  let out = fr;
  for (const d of DYN) {
    const m = d.re.exec(fr);
    if (!m) continue;
    const vals: string[] = [];
    d.order.forEach((n, i) => { vals[n] = m[i + 1]; });
    out = d.sw.replace(/⟦(\d+)⟧/g, (_, n) => vals[Number(n)] ?? "");
    break;
  }
  if (swCache.size > 2000) swCache.clear();
  swCache.set(fr, out);
  return out;
}

export function makeT(lang: Lang): T {
  if (lang === "sw") return (fr) => toSw(fr);
  return (fr, en) => (lang === "en" ? en : fr);
}

/** Paramètre régional pour Intl (dates, nombres). */
export function localeOf(lang: Lang): string {
  return lang === "en" ? "en-US" : lang === "sw" ? "sw" : "fr-FR";
}

/**
 * Traduction des textes « données » (noms de catégories, avantages des formules, exemples…) :
 * on cherche le texte français dans le dictionnaire de la langue ; sans entrée, on garde le français.
 */
export function td(lang: Lang, fr: string): string {
  if (lang === "en") return EN_DATA[fr] ?? fr;
  if (lang === "sw") return toSw(fr);
  return fr;
}
