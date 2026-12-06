import { Alert } from "react-native";

import { CatalogCategory, CatalogEvent } from "./api";
import { openWeb } from "./data";

export const minPrice = (c?: CatalogCategory) => (c ? c.prices.essentiel : 0);

/** Choisir un modèle : le site s'ouvre dans l'app (choix de la formule, paiement, personnalisation). */
export const chooseTemplate = (templateId: string, category: string, name: string) =>
  openWeb(`/modeles/${templateId}?categorie=${category}`, name);

/** La billetterie n'est pas encore ouverte : on l'annonce clairement. */
export const eventSoon = (e: CatalogEvent) =>
  Alert.alert(e.title, "Cet événement est un exemple. La réservation de billets arrive bientôt sur Aliko Event.");
