import * as SecureStore from "expo-secure-store";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

// Palette v3 « Super-App » : une seule couleur de marque, le vert profond #0B6E4F (+ vert pâle #E6F2EE et anthracite #111827). Pas de jaune ni d'or dans l'app (consigne du 20 déc. 2026).
// `gold` garde son nom pour les écrans existants mais porte la couleur d'action (vert) ; `accent` et `accentText` sont aussi des verts.
export const LIGHT = {
  bg: "#F5F7F6", card: "#FFFFFF", card2: "#E6F2EE", border: "#E5E7EB",
  gold: "#0B6E4F", primary: "#0B6E4F", onPrimary: "#FFFFFF", accent: "#0B6E4F", accentText: "#0B6E4F",
  text: "#111827", muted: "#4B5563", ok: "#0B6E4F", bad: "#B42318", field: "#9AA3B0",
};
export const DARK: typeof LIGHT = {
  bg: "#0E1512", card: "#16211C", card2: "#1C2B25", border: "#2A3A33",
  gold: "#3DBE90", primary: "#3DBE90", onPrimary: "#08261B", accent: "#3DBE90", accentText: "#3DBE90",
  text: "#F3F6F4", muted: "#A3B3AC", ok: "#4CC38A", bad: "#F0716A", field: "#5C6F67",
};
export const R = { card: 16, btn: 14, pill: 99, field: 12 };

/** Palette courante : objet mutable, relu à chaque rendu. */
export const C: typeof LIGHT = { ...LIGHT };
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
const ThemeCtx = createContext<Ctx>({ mode: "light", dark: false, setMode: () => {} });
const KEY = "aliko_theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>("light");
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => { if (v === "dark" || v === "light" || v === "auto") setModeState(v); }).catch(() => {});
  }, []);
  const dark = mode === "auto" ? system === "dark" : mode === "dark";
  applyPalette(dark); // avant le rendu des enfants
  const value = useMemo<Ctx>(() => ({
    mode, dark,
    setMode: (m) => { setModeState(m); SecureStore.setItemAsync(KEY, m).catch(() => {}); },
  }), [mode, dark]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

/** À appeler dans chaque écran pour qu'il se redessine au changement de thème. */
export function useTheme() { return useContext(ThemeCtx); }
