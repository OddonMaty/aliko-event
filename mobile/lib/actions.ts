import { router } from "expo-router";
import { Alert } from "react-native";

import { api, CatalogCategory, CatalogEvent } from "./api";
import { openWeb } from "./data";

export const minPrice = (c?: CatalogCategory) => (c ? c.prices.essentiel : 0);

/** Choisir un modèle : un brouillon est créé, puis l'éditeur s'ouvre (la formule et le paiement viennent à la fin). */
export async function chooseTemplate(templateId: string, category: string, _name?: string) {
  try {
    const r = await api<{ id: string }>("/api/v1/invitations", { method: "POST", body: { templateId, category } });
    router.push(`/editeur/${r.id}`);
  } catch (e) {
    Alert.alert("Création impossible", e instanceof Error ? e.message : "Erreur réseau");
  }
}

/** Événement réel : la page d'achat s'ouvre dans l'app. Exemple : on l'indique clairement. */
export const openEvent = (e: CatalogEvent) =>
  e.slug && !e.sample
    ? openWeb(`/evenements/${e.slug}`, e.title)
    : Alert.alert(e.title, "Ceci est un événement d'exemple, il n'a pas de billets en vente. Les vrais événements publiés par les organisateurs apparaissent en premier.");
