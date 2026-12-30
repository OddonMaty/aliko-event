// Favoris : cœur sur les hôtels et les événements, liste dans Profil → Mes favoris.
// Gardés sur le téléphone (avec de quoi afficher la carte sans réseau) ; effacés à la déconnexion.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import type { CatalogEvent } from "./api";
import { useI18n } from "./i18n";
import type { HotelCard } from "./hotels";
import { haptic } from "./motion";
import { cacheGet, cachePut, onOfflineCleared } from "./offline-store";
import { C } from "./theme";

export type FavItem = { kind: "event"; id: string; data: CatalogEvent } | { kind: "hotel"; id: string; data: HotelCard };

let list: FavItem[] = [];
let loaded = false;
const listeners = new Set<(l: FavItem[]) => void>();
const emit = () => listeners.forEach((f) => f(list));

async function loadOnce() {
  if (loaded) return;
  loaded = true;
  const saved = await cacheGet<FavItem[]>("favorites");
  if (saved && list.length === 0) { list = saved; emit(); }
}

/** À appeler à la déconnexion : la liste en mémoire repart vide (le fichier est effacé avec le reste de la copie locale). */
export function resetFavorites() { list = []; loaded = false; emit(); }

onOfflineCleared(resetFavorites);

export function toggleFavorite(item: FavItem) {
  list = list.some((f) => f.kind === item.kind && f.id === item.id) ? list.filter((f) => !(f.kind === item.kind && f.id === item.id)) : [item, ...list];
  emit();
  cachePut("favorites", list);
}

export function useFavorites() {
  const [items, setItems] = useState<FavItem[]>(list);
  useEffect(() => { listeners.add(setItems); loadOnce(); setItems(list); return () => { listeners.delete(setItems); }; }, []);
  return { items, has: (kind: FavItem["kind"], id: string) => items.some((f) => f.kind === kind && f.id === id) };
}

/** Cœur rond à poser sur une photo : plein et vert quand c'est un favori. `style` le place (position absolue). */
export function HeartButton({ item, style, size = 36 }: { item: FavItem; style?: StyleProp<ViewStyle>; size?: number }) {
  const { t } = useI18n();
  const { has } = useFavorites();
  const on = has(item.kind, item.id);
  return (
    <Pressable
      onPress={() => { haptic.select(); toggleFavorite(item); }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? t("Retirer des favoris") : t("Ajouter aux favoris")}
      style={[s.heart, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      <Ionicons name={on ? "heart" : "heart-outline"} size={Math.round(size * 0.55)} color={on ? C.primary : C.text} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  heart: { backgroundColor: "rgba(255,255,255,0.95)", alignItems: "center", justifyContent: "center" },
});
