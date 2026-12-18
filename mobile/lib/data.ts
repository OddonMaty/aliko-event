import { router } from "expo-router";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { api, clearToken, Invitation, MyTicket, webUrl } from "./api";

/** Charge les invitations de l'organisateur ; revient à la connexion si la session a expiré. */
export function useInvitations() {
  const [items, setItems] = useState<Invitation[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ invitations: Invitation[] }>("/api/v1/invitations");
      setItems(r.invitations);
      setError("");
    } catch (e) {
      if ((e as { status?: number }).status === 401) {
        await clearToken();
        router.replace("/login");
      } else setError(e instanceof Error ? e.message : "Erreur réseau");
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { items, error, refreshing, refresh, loading: items === null && !error };
}

/** Ouvre une page du site dans l'app (connecté), p. ex. « /modeles ». */
export async function openWeb(path: string, title: string) {
  router.push({ pathname: "/web", params: { url: await webUrl(path), title } });
}

import { Catalog } from "./api";

let catalogCache: Catalog | null = null;

/** Catalogue public (types d'événement, modèles, prix) ; gardé en mémoire pendant la session. */
export function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog | null>(catalogCache);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const c = await api<Catalog>("/api/v1/catalog", { auth: false });
      catalogCache = c;
      setCatalog(c);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau");
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { catalog, error, reload: load };
}

/** Mes billets payés (rafraîchis à chaque affichage de l'écran). */
export function useMyTickets() {
  const [items, setItems] = useState<MyTicket[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setItems((await api<{ tickets: MyTicket[] }>("/api/v1/tickets")).tickets);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau");
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { items, error, reload: load };
}

export interface Me { id: string; email: string; name: string; lang: string; roles: string[] }
let meCache: Me | null = null;
export const clearMeCache = () => { meCache = null; };

/** Profil du compte connecté (nom, e-mail, rôles) ; revient à la connexion si la session a expiré. */
export function useMe() {
  const [me, setMe] = useState<Me | null>(meCache);
  useFocusEffect(useCallback(() => {
    api<{ user: Me }>("/api/v1/me")
      .then((r) => { meCache = r.user; setMe(r.user); })
      .catch(async (e) => {
        if ((e as { status?: number }).status === 401) { await clearToken(); meCache = null; router.replace("/login"); }
      });
  }, []));
  return me;
}

export interface AppConfig { apiVersion: number; features: { emailCode?: boolean; transport?: boolean } }
/** Configuration publique du serveur (fonctions disponibles) ; repli prudent si injoignable. */
export async function getConfig(): Promise<AppConfig> {
  try { return await api<AppConfig>("/api/v1/config", { auth: false }); }
  catch { return { apiVersion: 1, features: {} }; }
}
