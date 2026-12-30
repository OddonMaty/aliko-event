import * as SecureStore from "expo-secure-store";

const KEY = "aliko_recent_searches";
const MAX = 6;

/** Dernières recherches faites sur ce téléphone (les plus récentes d'abord). */
export async function getRecent(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch { return []; }
}

/** Ajoute une recherche en tête de liste, sans doublon (sans tenir compte des majuscules). */
export async function addRecent(query: string): Promise<string[]> {
  const q = query.trim().slice(0, 60);
  if (q.length < 2) return getRecent();
  const next = [q, ...(await getRecent()).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX);
  try { await SecureStore.setItemAsync(KEY, JSON.stringify(next)); } catch { /* ignoré */ }
  return next;
}

export async function clearRecent() {
  try { await SecureStore.deleteItemAsync(KEY); } catch { /* ignoré */ }
}
