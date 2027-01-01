import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

import { clearOffline } from "./offline-store";

export const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string) ?? "";
const KEY = "aliko_token";
const GUEST = "aliko_guest";

/** Mode invité : l'utilisateur a choisi de parcourir l'app sans compte (effacé dès qu'il se connecte). */
export const isGuestChosen = async () => (await SecureStore.getItemAsync(GUEST).catch(() => null)) === "1";
export const setGuestChosen = () => SecureStore.setItemAsync(GUEST, "1").catch(() => {});

export const getToken = () => SecureStore.getItemAsync(KEY);
export const setToken = async (t: string) => { await SecureStore.setItemAsync(KEY, t); await SecureStore.deleteItemAsync(GUEST).catch(() => {}); };
export const clearToken = async () => { await SecureStore.deleteItemAsync(KEY); await clearOffline(); };

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

// Langue envoyée au serveur pour que les messages d'erreur soient dans la langue de l'app (mise à jour par I18nProvider).
let apiLang = "fr";
export const setApiLang = (l: string) => { apiLang = l; };
export const getApiLang = () => apiLang;

export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", "Accept-Language": apiLang };
  if (init.auth !== false) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Erreur réseau", (data as { code?: string }).code);
  return data as T;
}

/** Envoie un fichier (photo ou musique) à /api/upload ; renvoie l'adresse stockée. */
export async function uploadFile(file: { uri: string; name: string; type: string }, fields: Record<string, string>): Promise<string> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append("file", { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": apiLang };
  const token = await getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_URL}/api/upload`, { method: "POST", headers, body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Envoi impossible", (data as { code?: string }).code);
  return (data as { url: string }).url;
}

export interface Invitation {
  id: string; slug: string; url: string; category: string; tier: string; status: string;
  title: string; date: string | null; guestLimit: number; guestCount: number; rsvpCount: number; photo: string | null;
}
export interface Guest { id: string; name: string; partyType: string; attendance: string | null; partySize: number | null; checkedIn: boolean; link: string }
export interface GuestbookMsg { id: string; name: string; message: string; hidden: boolean; created_at: string }
export interface Rsvp { id: string; name: string; phone: string | null; attendance: string; party_size: number; drink: string | null; message: string | null; created_at: string }

export const STATUS_LABEL: Record<string, string> = {
  unpaid: "Brouillon", awaiting_payment: "Paiement en attente", draft: "Brouillon", published: "Publiée", suspended: "Suspendue", archived: "Archivée",
};

/** Ouvre une page du site dans l'app, déjà connecté (jeton à usage court). */
export async function webUrl(next: string): Promise<string> {
  // Sans compte : les pages publiques du site (légal, contact) s'ouvrent directement.
  if (!(await getToken())) return `${API_URL}${next}`;
  const { token } = await api<{ token: string }>("/api/m/handoff", { method: "POST" });
  return `${API_URL}/m/open?t=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
}

export interface CatalogCategory { id: string; label: string; tagline: string; photo: string; prices: { essentiel: number; standard: number; premium: number }; extraGuestCents: number }
export interface CatalogTemplate { id: string; name: string; categories: string[]; palette: { bg: string; fg: string; accent: string } }
export interface CatalogTier { id: string; label: string; blurb: string; features: string[] }
export interface CatalogEvent { cover?: string | null; id: string; slug?: string | null; sample?: boolean; kind: string; title: string; subtitle: string; date: string; place: string; priceCents: number }
export interface Catalog { commission?: string; baseGuests: number; categories: CatalogCategory[]; templates: CatalogTemplate[]; tiers: CatalogTier[]; eventKinds: { id: string; label: string }[]; events: CatalogEvent[] }

/** Prix en cents USD → « 12 $ » (ou « 12,50 $ »). */
export function usd(cents: number): string {
  const v = cents / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")} $`;
}

export interface MyTicket { code: string; holder: string | null; status: string; type: string; title: string; venue: string; city: string; startsAt: string; slug: string; orderId?: string; total?: number; eventCancelled?: boolean; canRefund?: boolean; refundable?: boolean }
