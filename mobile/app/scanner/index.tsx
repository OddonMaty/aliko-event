// Choix de l'événement à contrôler à l'entrée (organisateur).
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { dateLocale } from "../../lib/locale";

interface Ev { id: string; title: string; status: string; startsAt: string; sold: number; used: number }
const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lubumbashi" });

export default function ScannerChoix() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Ev[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ events: Ev[] }>("/api/v1/organizer/events");
      setItems(r.events.filter((e) => e.status === "published"));
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Contrôle des entrées", "Entry check")}</Text>
          <Text style={s.hSub}>{tr("Choisissez l'événement à contrôler", "Choose the event to check")}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!items && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />}
        {!!error && <View style={{ gap: 10 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>}
        {items?.length === 0 && (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="ticket-outline" size={28} color={C.primary} /></View>
            <Text style={s.emptyT}>{tr("Aucun événement en vente", "No event on sale")}</Text>
            <Text style={s.sub}>{tr("Les événements que vous organisez et qui sont publiés apparaissent ici.", "Events you organize and have published show up here.")}</Text>
          </View>
        )}
        {items?.map((e) => (
          <Pressable key={e.id} onPress={() => router.push(`/scanner/${e.id}`)} accessibilityRole="button" style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
            <View style={s.icon}><Ionicons name="qr-code-outline" size={24} color={C.primary} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name} numberOfLines={1}>{e.title}</Text>
              <Text style={s.sub} numberOfLines={1}>{day(e.startsAt)} · {tr(`${e.used} entrés sur ${e.sold} billets`, `${e.used} in of ${e.sold} tickets`)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 14 },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  name: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  emptyT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
}));
