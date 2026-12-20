// Contrôle d'entrée hors connexion : liste des billets téléchargée sur le téléphone + file des entrées à renvoyer.
// Tout reste sur l'appareil de l'agent ; la file est renvoyée au serveur dès que le réseau revient.
import * as FS from "expo-file-system/legacy";

import { api } from "./api";

export interface ManifestTicket { code: string; holder: string | null; type: string; used: boolean }
export interface Manifest { event: { id: string; title: string; startsAt: string }; generatedAt: string; tickets: ManifestTicket[] }
export interface QueuedScan { code: string; at: string }

const dir = () => `${FS.documentDirectory ?? ""}scan/`;
const file = (kind: "manifest" | "queue", eventId: string) => `${dir()}${kind}-${eventId.replace(/[^a-z0-9-]/gi, "")}.json`;

async function read<T>(kind: "manifest" | "queue", eventId: string): Promise<T | null> {
  try {
    const f = file(kind, eventId);
    const info = await FS.getInfoAsync(f);
    if (!info.exists) return null;
    return JSON.parse(await FS.readAsStringAsync(f)) as T;
  } catch { return null; }
}

async function write(kind: "manifest" | "queue", eventId: string, data: unknown) {
  try {
    await FS.makeDirectoryAsync(dir(), { intermediates: true }).catch(() => {});
    await FS.writeAsStringAsync(file(kind, eventId), JSON.stringify(data));
  } catch { /* stockage plein ou indisponible : le contrôle en ligne continue de fonctionner */ }
}

export const loadManifest = (eventId: string) => read<Manifest>("manifest", eventId);
export const loadQueue = async (eventId: string) => (await read<QueuedScan[]>("queue", eventId)) ?? [];
export const saveQueue = (eventId: string, q: QueuedScan[]) => write("queue", eventId, q);

/** Télécharge la liste des billets de l'événement (réseau requis) et la garde sur le téléphone. */
export async function downloadManifest(eventId: string): Promise<Manifest> {
  const m = await api<Manifest>(`/api/v1/events/${eventId}/manifest`);
  await write("manifest", eventId, m);
  return m;
}

/** Extrait le code billet d'un QR (le QR peut contenir une adresse complète). */
export const normalizeCode = (raw: string) => raw.trim().toUpperCase().replace(/^.*\//, "");
export const isTicketCode = (s: string) => /^AT-[0-9A-F]{18}$/.test(s);
