import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

export const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string) ?? "";
const KEY = "aliko_token";

export const getToken = () => SecureStore.getItemAsync(KEY);
export const setToken = (t: string) => SecureStore.setItemAsync(KEY, t);
export const clearToken = () => SecureStore.deleteItemAsync(KEY);

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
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
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Erreur réseau");
  return data as T;
}

export interface Invitation {
  id: string; slug: string; url: string; category: string; tier: string; status: string;
  title: string; date: string | null; guestLimit: number; guestCount: number; rsvpCount: number; photo: string | null;
}
export interface Guest { id: string; name: string; partyType: string; attendance: string | null; checkedIn: boolean; link: string }
export interface Rsvp { id: string; name: string; phone: string | null; attendance: string; party_size: number; drink: string | null; message: string | null; created_at: string }

export const STATUS_LABEL: Record<string, string> = {
  awaiting_payment: "Paiement en attente", draft: "Brouillon", published: "Publiée", suspended: "Suspendue", archived: "Archivée",
};

/** Ouvre une page du site dans l'app, déjà connecté (jeton à usage court). */
export async function webUrl(next: string): Promise<string> {
  const { token } = await api<{ token: string }>("/api/m/handoff", { method: "POST" });
  return `${API_URL}/m/open?t=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`;
}
