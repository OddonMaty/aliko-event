import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, getToken, setApiLang } from "./api";
import { setDateLang } from "./locale";
import { EN_APP, SW_APP } from "./i18n-data/app";
import { SW_DATA, SW_DYN } from "./i18n-data/sw-web";

/** Langues de l'application. Le français est la langue d'origine de tous les textes. */
export type Lang = "fr" | "en" | "sw";
export const LANGS: { id: Lang; label: string }[] = [
  { id: "fr", label: "Français" },
  { id: "en", label: "English" },
  { id: "sw", label: "Kiswahili" },
];
export const isLang = (v: unknown): v is Lang => v === "fr" || v === "en" || v === "sw";

const KEY = "aliko_lang";

// Kiswahili : dictionnaire de l'app, puis dictionnaire du site (copié), puis textes à variables ⟦n⟧ ; sans entrée on garde le français.
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DYN = SW_DYN.map(([fr, sw]) => {
  const parts = fr.split(/⟦\d+⟧/);
  const order = [...fr.matchAll(/⟦(\d+)⟧/g)].map((m) => Number(m[1]));
  return { re: new RegExp("^" + parts.map(escRe).join("([\\s\\S]+?)") + "$"), order, sw };
}).sort((a, b) => b.re.source.length - a.re.source.length);

function toSw(fr: string): string {
  const hit = SW_APP[fr] ?? SW_DATA[fr];
  if (hit !== undefined) return hit;
  for (const d of DYN) {
    const m = d.re.exec(fr);
    if (!m) continue;
    const vals: string[] = [];
    d.order.forEach((n, i) => { vals[n] = m[i + 1]; });
    return d.sw.replace(/⟦(\d+)⟧/g, (_, n) => vals[Number(n)] ?? "");
  }
  return fr;
}

/** t("texte français") ; en anglais on peut fournir le texte en second argument, sinon dictionnaire de l'app. */
export type T = (fr: string, en?: string) => string;
export function makeT(lang: Lang): T {
  if (lang === "sw") return (fr) => toSw(fr);
  if (lang === "en") return (fr, en) => en ?? EN_APP[fr] ?? fr;
  return (fr) => fr;
}

/** Langue du téléphone, repli français. */
function deviceLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    if (loc.startsWith("sw")) return "sw";
    if (loc.startsWith("en")) return "en";
  } catch { /* ignoré */ }
  return "fr";
}

type Ctx = { lang: Lang; t: T; setLang: (l: Lang) => void; adoptAccountLang: (l: unknown) => void };
const I18nCtx = createContext<Ctx>({ lang: "fr", t: makeT("fr"), setLang: () => {}, adoptAccountLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang());
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => { if (isLang(v)) setLangState(v); }).catch(() => {});
  }, []);
  useEffect(() => { setApiLang(lang); setDateLang(lang); }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    SecureStore.setItemAsync(KEY, l).catch(() => {});
    // La langue suit le compte : le site et l'app affichent la même (échec ignoré hors-ligne).
    getToken().then((tok) => { if (tok) api("/api/v1/me", { method: "PATCH", body: { lang: l } }).catch(() => {}); }).catch(() => {});
  }, []);
  // À la connexion, la langue du compte l'emporte.
  const adoptAccountLang = useCallback((l: unknown) => {
    if (!isLang(l)) return;
    setLangState(l);
    SecureStore.setItemAsync(KEY, l).catch(() => {});
  }, []);

  const value = useMemo<Ctx>(() => ({ lang, t: makeT(lang), setLang, adoptAccountLang }), [lang, setLang, adoptAccountLang]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);
