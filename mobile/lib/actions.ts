import { Alert } from "react-native";

import { CatalogCategory, CatalogEvent } from "./api";
import { openWeb } from "./data";

export const minPrice = (c?: CatalogCategory) => (c ? c.prices.essentiel : 0);

/** Choisir un modèle : le site s'ouvre dans l'app (choix de la formule, paiement, personnalisation). */
export const chooseTemplate = (templateId: string, category: string, name: string) =>
  openWeb(`/modeles/${templateId}?categorie=${category}`, name);

/** Événement réel : la page d'achat s'ouvre dans l'app. Exemple : on l'indique clairement. */
export const openEvent = (e: CatalogEvent) =>
  e.slug && !e.sample
    ? openWeb(`/evenements/${e.slug}`, e.title)
    : Alert.alert(e.title, "Ceci est un événement d'exemple, il n'a pas de billets en vente. Les vrais événements publiés par les organisateurs apparaissent en premier.");
