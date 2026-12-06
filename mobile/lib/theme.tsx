import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

export const DARK = {
  bg: "#0b0b0a", card: "#16150f", card2: "#1d1b12", border: "#2a2819",
  gold: "#d4af37", text: "#f4efe0", muted: "#9a9482", ok: "#4caf7d", bad: "#d9534f",
};
export const LIGHT: typeof DARK = {
  bg: "#faf7ee", card: "#ffffff", card2: "#f3eedd", border: "#e3dcc6",
  gold: "#a87f12", text: "#1d1b12", muted: "#6d6858", ok: "#2e8b57", bad: "#c0392b",
};
export const R = { card: 16, btn: 12, pill: 99 };

/** Palette courante : objet mutable, relu à chaque rendu. */
export const C: typeof DARK = { ...DARK };
let version = 0;

function applyPalette(dark: boolean) {
  const next = dark ? DARK : LIGHT;
  if (C.bg === next.bg) return;
  Object.assign(C, next);
  version++;
}

/** Feuille de style recalculée quand le thème change (à la place de StyleSheet.create direct). */
export function themed<T extends object>(make: () => T): T {
  let cache: T | null = null;
  let seen = -1;
  return new Proxy({} as T, {
    get(_t, key) {
      if (cache === null || seen !== version) { cache = make(); seen = version; }
      return (cache as Record<string | symbol, unknown>)[key];
    },
  });
}

export type Mode = "auto" | "dark" | "light";
type Ctx = { mode: Mode; dark: boolean; setMode: (m: Mode) => void };
const ThemeCtx = createContext<Ctx>({ mode: "dark", dark: true, setMode: () => {} });
const KEY = "aliko_theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>("dark");
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => { if (v === "dark" || v === "light" || v === "auto") setModeState(v); }).catch(() => {});
  }, []);
  const dark = mode === "auto" ? system !== "light" : mode === "dark";
  applyPalette(dark); // avant le rendu des enfants
  const value = useMemo<Ctx>(() => ({
    mode, dark,
    setMode: (m) => { setModeState(m); SecureStore.setItemAsync(KEY, m).catch(() => {}); },
  }), [mode, dark]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

/** À appeler dans chaque écran pour qu'il se redessine au changement de thème. */
export function useTheme() { return useContext(ThemeCtx); }
