"use client";

import * as React from "react";

import { makeT, type Lang, type T } from "@/lib/i18n";

const Ctx = React.createContext<Lang>("fr");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

/** Langue courante, côté navigateur. */
export function useLang(): Lang {
  return React.useContext(Ctx);
}

/** Traducteur côté navigateur : const t = useT(); t("texte français", "English text"). */
export function useT(): T {
  const lang = React.useContext(Ctx);
  return React.useMemo(() => makeT(lang), [lang]);
}
