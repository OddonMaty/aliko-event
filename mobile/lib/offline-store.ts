// Copie locale des billets de l'acheteur : listes (JSON) et codes QR (PNG), pour les ouvrir sans réseau.
// Tout reste sur le téléphone, dans le dossier de l'app ; effacé à la déconnexion et à la suppression du compte.
import * as FS from "expo-file-system/legacy";

export const offlineDir = () => `${FS.documentDirectory ?? ""}offline/`;
export const safeName = (k: string) => k.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80);

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const f = `${offlineDir()}${safeName(key)}.json`;
    const info = await FS.getInfoAsync(f);
    if (!info.exists) return null;
    return JSON.parse(await FS.readAsStringAsync(f)) as T;
  } catch { return null; }
}

export async function cachePut(key: string, data: unknown): Promise<void> {
  try {
    await FS.makeDirectoryAsync(offlineDir(), { intermediates: true }).catch(() => {});
    await FS.writeAsStringAsync(`${offlineDir()}${safeName(key)}.json`, JSON.stringify(data));
  } catch { /* stockage plein ou indisponible : l'affichage en ligne continue de fonctionner */ }
}

const clearedHooks = new Set<() => void>();
/** Pour les copies gardées en mémoire (ex. favoris) : appelé quand la copie locale est effacée. */
export const onOfflineCleared = (f: () => void) => { clearedHooks.add(f); };

/** Efface toute la copie locale (billets et favoris de la personne qui se déconnecte). */
export async function clearOffline(): Promise<void> {
  try { await FS.deleteAsync(offlineDir(), { idempotent: true }); } catch { /* rien à effacer */ }
  clearedHooks.forEach((f) => f());
}
