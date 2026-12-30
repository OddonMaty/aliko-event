import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { openEvent } from "../lib/actions";
import { API_URL, usd } from "../lib/api";
import { HeartButton, useFavorites } from "../lib/favorites";
import { F, H } from "../lib/fonts";
import { useI18n } from "../lib/i18n";
import { monthShort } from "../lib/locale";
import { FadeIn, Tap } from "../lib/motion";
import { C, themed, useTheme } from "../lib/theme";

const shortDate = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return m && d ? `${d} ${monthShort(m)}` : iso;
};

// Mes favoris : les hôtels et événements marqués d'un cœur, gardés sur le téléphone (visibles sans réseau).
// Écran conçu dans le style de l'app (la maquette n'en a pas) : liste à icône à gauche, comme le Profil.
export default function Favoris() {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { items } = useFavorites();
  const [tab, setTab] = useState<"all" | "event" | "hotel">("all");
  const shown = items.filter((f) => tab === "all" || f.kind === tab);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <Tap onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Retour")} style={s.back}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </Tap>
        <Text style={s.h1}>{t("Mes favoris")}</Text>
      </View>
      <View style={s.seg}>
        {([["all", t("Tous")], ["event", t("Événements")], ["hotel", t("Hôtels")]] as const).map(([id, label]) => (
          <Tap key={id} onPress={() => setTab(id)} style={[s.segItem, tab === id && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
            <Text style={[s.segT, tab === id && { color: C.onPrimary, fontFamily: F.bold }]} numberOfLines={1}>{label}</Text>
          </Tap>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}>
        {shown.length === 0 && (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="heart-outline" size={32} color={C.primary} /></View>
            <Text style={s.emptyT}>{t("Aucun favori")}</Text>
            <Text style={s.emptyS}>{t("Touchez le cœur d'un hôtel ou d'un événement pour le retrouver ici.")}</Text>
          </View>
        )}
        {shown.map((f, i) => {
          const isEvent = f.kind === "event";
          const photo = f.kind === "event" ? (f.data.cover ?? `${API_URL}/api/m/poster/${f.data.id}`) : f.data.photo;
          const title = f.kind === "event" ? f.data.title : f.data.name;
          return (
            <FadeIn key={`${f.kind}-${f.id}`} delay={Math.min(i, 6) * 40}>
              <Tap
                onPress={() => (f.kind === "event" ? openEvent(f.data) : router.push({ pathname: "/hotel/[id]", params: { id: f.id } }))}
                style={s.row}
                accessibilityRole="button"
                accessibilityLabel={title}
              >
                <View style={s.thumb}>
                  {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Ionicons name={isEvent ? "ticket-outline" : "bed-outline"} size={24} color={C.primary} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.kind}>{isEvent ? t("Événement") : t("Hôtel")}</Text>
                  <Text style={s.rowT} numberOfLines={1}>{title}</Text>
                  <Text style={s.rowS} numberOfLines={1}>
                    {f.kind === "event"
                      ? `${shortDate(f.data.date)} • ${f.data.place}${f.data.priceCents > 0 ? ` • ${t("dès")} ${usd(f.data.priceCents)}` : ""}`
                      : `${f.data.city}${f.data.fromUsdCents != null ? ` • ${t("dès")} ${usd(f.data.fromUsdCents)} / ${t("nuit")}` : ""}`}
                  </Text>
                </View>
                <HeartButton item={f} size={38} style={s.heartRow} />
              </Tap>
            </FadeIn>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 10 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  h1: { flex: 1, color: C.text, fontFamily: H.extrabold, fontSize: 24, lineHeight: 30 },
  seg: { flexDirection: "row", marginHorizontal: 16, marginBottom: 4, padding: 5, borderRadius: 16, backgroundColor: C.card2 },
  segItem: { flex: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  thumb: { width: 64, height: 64, borderRadius: 16, overflow: "hidden", backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  kind: { color: C.primary, fontFamily: F.semibold, fontSize: 12 },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  rowS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  heartRow: { backgroundColor: C.card2 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 56, paddingHorizontal: 24 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyT: { color: C.text, fontFamily: H.bold, fontSize: 18 },
  emptyS: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20, textAlign: "center" },
}));
