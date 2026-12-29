import * as SecureStore from "expo-secure-store";

const KEY = "aliko_onboarded";

/** L'écran de bienvenue a-t-il déjà été vu sur ce téléphone ? */
export async function isOnboarded(): Promise<boolean> {
  try { return (await SecureStore.getItemAsync(KEY)) === "1"; } catch { return true; }
}

export async function markOnboarded() {
  try { await SecureStore.setItemAsync(KEY, "1"); } catch { /* ignoré */ }
}
