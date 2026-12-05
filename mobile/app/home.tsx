import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { api, clearToken, Invitation, STATUS_LABEL, webUrl } from "../lib/api";
import { C } from "../lib/theme";

export default function Home() {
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
      } else setError(e instanceof Error ? e.message : "Erreur");
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function openWeb(path: string, title: string) {
    router.push({ pathname: "/web", params: { url: await webUrl(path), title } });
  }

  if (!items && !error) return <View style={s.center}><ActivityIndicator color={C.gold} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={items ?? []}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.gold} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListHeaderComponent={!!error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
        ListEmptyComponent={<Text style={s.empty}>Aucune invitation pour le moment. Créez votre première invitation.</Text>}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => router.push(`/invitation/${item.id}`)}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardT} numberOfLines={1}>{item.title || "Sans titre"}</Text>
              <Text style={s.cardS}>{item.date ?? "Date à définir"} · {item.rsvpCount} réponse(s) · {item.guestCount}/{item.guestLimit} invités</Text>
            </View>
            <Text style={[s.badge, item.status === "published" && { color: C.ok, borderColor: C.ok }]}>{STATUS_LABEL[item.status] ?? item.status}</Text>
          </Pressable>
        )}
      />
      <View style={s.bar}>
        <Pressable style={s.primary} onPress={() => openWeb("/modeles", "Nouvelle invitation")}><Text style={s.primaryT}>+ Nouvelle invitation</Text></Pressable>
        <Pressable onPress={async () => { await clearToken(); router.replace("/login"); }}><Text style={s.out}>Déconnexion</Text></Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, justifyContent: "center" },
  empty: { color: C.muted, textAlign: "center", marginTop: 48 },
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  cardT: { color: C.text, fontSize: 16, fontWeight: "600" },
  cardS: { color: C.muted, fontSize: 12, marginTop: 4 },
  badge: { color: C.muted, borderColor: C.border, borderWidth: 1, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11 },
  bar: { padding: 16, gap: 10, borderTopWidth: 1, borderColor: C.border, alignItems: "center" },
  primary: { backgroundColor: C.gold, borderRadius: 12, padding: 14, alignSelf: "stretch", alignItems: "center" },
  primaryT: { color: C.bg, fontWeight: "700" },
  out: { color: C.muted, fontSize: 12 },
});
