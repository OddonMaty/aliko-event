// Espace hôtelier : la liste de mes hôtels avec le nombre de demandes à traiter.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { F, H } from "../../lib/fonts";
import type { ManagedHotel } from "../../lib/hotelier";
import { useI18n } from "../../lib/i18n";
import { C, themed, useTheme } from "../../lib/theme";

export default function Hotelier() {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<ManagedHotel[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try { setError(""); setList((await api<{ hotels: ManagedHotel[] }>("/api/v1/hotels/manage")).hotels); }
    catch (e) { setError(e instanceof Error ? e.message : t("Erreur réseau")); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Retour")}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <Text style={s.title}>{t("Mon hôtel", "My hotel")}</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!!error && <Text style={s.err}>{error}</Text>}
        {!list && !error && <ActivityIndicator color={C.primary} />}
        {list && list.length === 0 && <Text style={s.empty}>{t("Aucun hôtel ne vous est rattaché. L'administration peut vous nommer gestionnaire de votre hôtel.", "No hotel is linked to you. The administration can make you manager of your hotel.")}</Text>}
        {list?.map((h) => (
          <Pressable key={h.id} onPress={() => router.push({ pathname: "/hotelier/[id]", params: { id: h.id } })} style={s.card} accessibilityRole="button" accessibilityLabel={h.name}>
            <View style={s.icon}><Ionicons name="bed-outline" size={24} color={C.primary} /></View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.name} numberOfLines={1}>{h.name}</Text>
              <Text style={s.sub} numberOfLines={1}>{h.city} · {h.published ? t("Visible") : t("Masqué")}</Text>
            </View>
            {h.pending > 0 && <View style={s.badge}><Text style={s.badgeT}>{h.pending}</Text></View>}
            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 10 },
  title: { color: C.text, fontFamily: H.bold, fontSize: 18 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14 },
  empty: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20, textAlign: "center", padding: 24 },
  card: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  icon: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  name: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  badge: { minWidth: 26, height: 26, borderRadius: 13, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  badgeT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 13 },
}));
