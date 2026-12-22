// Choix du départ à contrôler à l'embarquement (agent d'embarquement, gestionnaire de compagnie ou administrateur).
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
import { dayShort, hhmm } from "../../lib/transport";

interface AgentTrip { id: string; company: string; mode: "boat" | "bus"; vessel: string; fromCity: string; toCity: string; departsAt: string; arrivesAt: string; sold: number; boarded: number }

export default function EmbarquementChoix() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<AgentTrip[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await api<{ trips: AgentTrip[] }>("/api/v1/transport/agent/trips")).trips);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profil"));

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Embarquement", "Boarding")}</Text>
          <Text style={s.hSub}>{tr("Choisissez le départ à contrôler", "Choose the trip to check")}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!items && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />}
        {!!error && <View style={{ gap: 10 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>}
        {items?.length === 0 && (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="boat-outline" size={28} color={C.primary} /></View>
            <Text style={s.emptyT}>{tr("Aucun départ à contrôler", "No trip to check")}</Text>
            <Text style={s.sub}>{tr("Les départs de votre compagnie, de moins de 12 h ou dans les 3 prochains jours, apparaissent ici.", "Your company's trips from the last 12 hours or the next 3 days show up here.")}</Text>
          </View>
        )}
        {items?.map((e) => (
          <Pressable key={e.id} onPress={() => router.push(`/embarquement/${e.id}`)} accessibilityRole="button" style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
            <View style={s.icon}><Ionicons name={e.mode === "boat" ? "boat-outline" : "bus-outline"} size={24} color={C.primary} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name} numberOfLines={1}>{e.fromCity} → {e.toCity}</Text>
              <Text style={s.sub} numberOfLines={1}>{e.vessel} · {e.company}</Text>
              <Text style={s.sub} numberOfLines={1}>{dayShort(e.departsAt)} · {hhmm(e.departsAt)} · {tr(`${e.boarded} embarqués sur ${e.sold}`, `${e.boarded} boarded of ${e.sold}`)}</Text>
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
