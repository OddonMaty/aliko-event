import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps, useEffect, useMemo, useState } from "react";
import { Image, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { openEvent } from "../lib/actions";
import { api, API_URL, CatalogEvent, usd } from "../lib/api";
import { useCatalog } from "../lib/data";
import { F, H } from "../lib/fonts";
import { HotelCard } from "../lib/hotels";
import { useI18n } from "../lib/i18n";
import { monthShort } from "../lib/locale";
import { FadeIn, haptic, Tap } from "../lib/motion";
import { addRecent, clearRecent, getRecent } from "../lib/recent";
import { C, themed, useTheme } from "../lib/theme";
import { CITIES } from "../lib/transport";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Minuscules et sans accents, pour que « goma », « Goma » et « GOMA » se valent (« hôtel » = « hotel »). */
const norm = (s: string) => {
  let x = s.toLowerCase();
  try { x = x.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch { /* ignoré */ }
  return x.trim();
};
const matches = (haystack: string, q: string) => {
  const h = norm(haystack);
  return q.split(/\s+/).filter(Boolean).every((w) => h.includes(w));
};
const shortDate = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return m && d ? `${d} ${monthShort(m)}` : iso;
};

// Recherche unifiée : un seul champ pour les événements, les hôtels et les trajets.
// Écran conçu dans le style de l'app (pas de maquette) : recherches récentes et villes populaires quand le champ est vide.
export default function Recherche() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { catalog } = useCatalog();
  const [hotels, setHotels] = useState<HotelCard[]>([]);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(true);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    getRecent().then(setRecent);
    api<{ hotels: HotelCard[] }>("/api/v1/hotels").then((r) => setHotels(r.hotels)).catch(() => undefined);
  }, []);

  const q = norm(query);
  const events = useMemo(() => (catalog?.events ?? []).filter((e) => !!q && matches(`${e.title} ${e.subtitle} ${e.place} ${catalog?.eventKinds.find((k) => k.id === e.kind)?.label ?? ""}`, q)).slice(0, 6), [catalog, q]);
  const hotelHits = useMemo(() => hotels.filter((h) => !!q && matches(`${h.name} ${h.city} ${h.address}`, q)).slice(0, 6), [hotels, q]);
  const tripCities = useMemo(() => CITIES.filter((c) => !!q && norm(c).includes(q)), [q]);
  const tripWord = !!q && ["bateau", "bus", "boat", "voyage", "trajet", "trip", "travel", "safari"].some((w) => w.startsWith(q) && q.length >= 3);
  const total = events.length + hotelHits.length + tripCities.length + (tripWord ? 1 : 0);

  // Villes proposées quand le champ est vide : celles des événements, des hôtels et des lignes de transport.
  const popular = useMemo(() => {
    const seen = new Map<string, string>();
    for (const name of [...CITIES, ...hotels.map((h) => h.city), ...(catalog?.events ?? []).map((e) => e.place)]) {
      const n = name?.trim();
      if (n && !seen.has(norm(n))) seen.set(norm(n), n);
    }
    return [...seen.values()].slice(0, 8).map((name) => {
      const ev = (catalog?.events ?? []).filter((e) => norm(e.place) === norm(name)).length;
      const ho = hotels.filter((h) => norm(h.city) === norm(name)).length;
      const parts = [
        ev > 0 ? `${ev} ${ev > 1 ? t("événements") : t("événement")}` : "",
        ho > 0 ? `${ho} ${ho > 1 ? t("hôtels") : t("hôtel")}` : "",
        CITIES.some((c) => norm(c) === norm(name)) ? t("Trajets") : "",
      ].filter(Boolean);
      return { name, sub: parts.join(" · ") };
    });
  }, [catalog, hotels, t]);

  const remember = () => { if (query.trim().length >= 2) addRecent(query).then(setRecent); };
  const choose = (text: string) => { haptic.select(); setQuery(text); };
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  const openHit = (go: () => void) => { remember(); Keyboard.dismiss(); go(); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <Tap onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Fermer")} style={s.close}>
          <Ionicons name="close" size={26} color={C.text} />
        </Tap>
        <View style={[s.field, focused && { borderColor: C.primary }]}>
          <Ionicons name="search" size={20} color={focused ? C.primary : C.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={() => { remember(); Keyboard.dismiss(); }}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            placeholder={t("Événement, hôtel ou ville")}
            placeholderTextColor={C.muted}
            accessibilityLabel={t("Rechercher")}
            style={s.input}
          />
          {query.length > 0 && (
            <Tap onPress={() => setQuery("")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Effacer")}>
              <Ionicons name="close-circle" size={20} color={C.muted} />
            </Tap>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 28, gap: 22 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {!q && (
          <>
            {recent.length > 0 && (
              <FadeIn style={{ gap: 4 }}>
                <View style={s.head}>
                  <Text style={s.h2}>{t("Recherches récentes")}</Text>
                  <Tap onPress={() => { clearRecent(); setRecent([]); }} hitSlop={8} accessibilityRole="button"><Text style={s.link}>{t("Effacer")}</Text></Tap>
                </View>
                {recent.map((r) => (
                  <Tap key={r} onPress={() => choose(r)} style={s.row} accessibilityRole="button">
                    <View style={s.iconDot}><Ionicons name="time-outline" size={20} color={C.primary} /></View>
                    <Text style={s.rowT} numberOfLines={1}>{r}</Text>
                  </Tap>
                ))}
              </FadeIn>
            )}
            <FadeIn delay={60} style={{ gap: 4 }}>
              <Text style={s.h2}>{t("Villes populaires")}</Text>
              {popular.map((p) => (
                <Tap key={p.name} onPress={() => choose(p.name)} style={s.row} accessibilityRole="button" accessibilityLabel={p.name}>
                  <View style={s.iconDot}><Ionicons name="business-outline" size={20} color={C.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowT} numberOfLines={1}>{p.name}</Text>
                    {!!p.sub && <Text style={s.rowS} numberOfLines={1}>{p.sub}</Text>}
                  </View>
                  <Ionicons name="arrow-up-outline" size={18} color={C.muted} style={{ transform: [{ rotate: "-45deg" }] }} />
                </Tap>
              ))}
            </FadeIn>
          </>
        )}

        {!!q && total === 0 && (
          <FadeIn style={s.empty}>
            <Ionicons name="search-outline" size={34} color={C.muted} />
            <Text style={s.emptyT}>{t("Aucun résultat pour")} « {query.trim()} »</Text>
            <Text style={s.emptyS}>{t("Essayez une ville, un événement ou un hôtel.")}</Text>
          </FadeIn>
        )}

        {events.length > 0 && (
          <FadeIn style={{ gap: 4 }}>
            <Text style={s.h2}>{t("Événements")}</Text>
            {events.map((e) => <EventRow key={e.id} e={e} kind={catalog?.eventKinds.find((k) => k.id === e.kind)?.label ?? ""} onPress={() => openHit(() => openEvent(e))} />)}
          </FadeIn>
        )}

        {hotelHits.length > 0 && (
          <FadeIn style={{ gap: 4 }}>
            <Text style={s.h2}>{t("Hôtels")}</Text>
            {hotelHits.map((h) => (
              <Tap key={h.id} onPress={() => openHit(() => router.push({ pathname: "/hotel/[id]", params: { id: h.id } }))} style={s.row} accessibilityRole="button" accessibilityLabel={`${h.name} ${h.city}`}>
                <Thumb uri={h.photo} icon="bed-outline" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.rowT} numberOfLines={1}>{h.name}</Text>
                  <Text style={s.tag} numberOfLines={1}>{t("Hôtel")}{h.stars > 0 ? ` • ${h.stars} ★` : ""}</Text>
                  <Text style={s.rowS} numberOfLines={1}>{h.city}</Text>
                  {h.fromUsdCents != null && <Text style={s.price}>{t("dès")} {usd(h.fromUsdCents)}</Text>}
                </View>
              </Tap>
            ))}
          </FadeIn>
        )}

        {(tripCities.length > 0 || tripWord) && (
          <FadeIn style={{ gap: 4 }}>
            <Text style={s.h2}>{t("Trajets")}</Text>
            {tripCities.map((c) => (
              <Tap key={c} onPress={() => openHit(() => router.push({ pathname: "/explorer", params: { section: "travel", city: c } }))} style={s.row} accessibilityRole="button">
                <View style={s.iconDot}><Ionicons name="boat-outline" size={20} color={C.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowT} numberOfLines={1}>{t("Trajets vers")} {c}</Text>
                  <Text style={s.rowS}>{t("Bateau et bus")}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Tap>
            ))}
            {tripWord && (
              <Tap onPress={() => openHit(() => router.push({ pathname: "/explorer", params: { section: "travel" } }))} style={s.row} accessibilityRole="button">
                <View style={s.iconDot}><Ionicons name="boat-outline" size={20} color={C.primary} /></View>
                <Text style={[s.rowT, { flex: 1 }]} numberOfLines={1}>{t("Trajets en bateau et en bus")}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Tap>
            )}
          </FadeIn>
        )}
      </ScrollView>
    </View>
  );
}

function Thumb({ uri, icon }: { uri?: string | null; icon: IconName }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={s.thumb}>
      {uri && !failed ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} /> : <Ionicons name={icon} size={22} color={C.primary} />}
    </View>
  );
}

function EventRow({ e, kind, onPress }: { e: CatalogEvent; kind: string; onPress: () => void }) {
  const { t } = useI18n();
  return (
    <Tap onPress={onPress} style={s.row} accessibilityRole="button" accessibilityLabel={e.title}>
      <Thumb uri={e.cover ?? `${API_URL}/api/m/poster/${e.id}`} icon="ticket-outline" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.rowT} numberOfLines={1}>{e.title}</Text>
        {!!kind && <Text style={s.tag} numberOfLines={1}>{kind}</Text>}
        <Text style={s.rowS} numberOfLines={1}>{shortDate(e.date)} • {e.place}</Text>
        {e.priceCents > 0 && <Text style={s.price}>{t("dès")} {usd(e.priceCents)}</Text>}
      </View>
    </Tap>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 14 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  field: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border },
  input: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 16, paddingVertical: 0 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  h2: { color: C.text, fontFamily: H.bold, fontSize: 18, marginBottom: 6 },
  link: { color: C.primary, fontFamily: F.semibold, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingVertical: 8 },
  iconDot: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  thumb: { width: 76, height: 76, borderRadius: 16, overflow: "hidden", backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  rowS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  tag: { color: C.primary, fontFamily: F.semibold, fontSize: 13 },
  price: { color: C.muted, fontFamily: F.medium, fontSize: 13 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 40, paddingHorizontal: 16 },
  emptyT: { color: C.text, fontFamily: F.semibold, fontSize: 16, textAlign: "center" },
  emptyS: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
}));
