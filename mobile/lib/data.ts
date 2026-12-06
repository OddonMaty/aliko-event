import { router } from "expo-router";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { api, clearToken, Invitation, webUrl } from "./api";

/** Charge les invitations de l'organisateur ; revient à la connexion si la session a expiré. */
export function useInvitations() {
  const [items, setItems] = useState<Invitation[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ invitations: Invitation[] }>("/api/m/invitations");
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
