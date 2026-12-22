// Embarquement hors connexion : manifeste du départ téléchargé sur le téléphone + file des embarquements à renvoyer.
import * as FS from "expo-file-system/legacy";

import { api } from "./api";

export interface Passenger { code: string; name: string; className: string; idType: string; idNumber: string; boarded: boolean }
export interface BoardingManifest { trip: { id: string; vessel: string; company: string; fromCity: string; toCity: string; departsAt: string }; generatedAt: string; passengers: Passenger[] }
export interface QueuedBoarding { code: string; at: string }

const dir = () => `${FS.documentDirectory ?? ""}boarding/`;
const file = (kind: "manifest" | "queue", tripId: string) => `${dir()}${kind}-${tripId.replace(/[^a-z0-9-]/gi, "")}.json`;

async function read<T>(kind: "manifest" | "queue", tripId: string): Promise<T | null> {
  try {
    const f = file(kind, tripId);
    const info = await FS.getInfoAsync(f);
    if (!info.exists) return null;
    return JSON.parse(await FS.readAsStringAsync(f)) as T;
  } catch { return null; }
}

async function write(kind: "manifest" | "queue", tripId: string, data: unknown) {
  try {
    await FS.makeDirectoryAsync(dir(), { intermediates: true }).catch(() => {});
    await FS.writeAsStringAsync(file(kind, tripId), JSON.stringify(data));
  } catch { /* stockage plein ou indisponible : le contrôle en ligne continue de fonctionner */ }
}

export const loadBoardingManifest = (tripId: string) => read<BoardingManifest>("manifest", tripId);
export const loadBoardingQueue = async (tripId: string) => (await read<QueuedBoarding[]>("queue", tripId)) ?? [];
export const saveBoardingQueue = (tripId: string, q: QueuedBoarding[]) => write("queue", tripId, q);

/** Télécharge le manifeste du départ (réseau requis) et le garde sur le téléphone. */
export async function downloadBoardingManifest(tripId: string): Promise<BoardingManifest> {
  const m = await api<BoardingManifest>(`/api/v1/transport/trips/${tripId}/manifest`);
  await write("manifest", tripId, m);
  return m;
}

export const isTripCode = (s: string) => /^TR-[0-9A-F]{18}$/.test(s);
