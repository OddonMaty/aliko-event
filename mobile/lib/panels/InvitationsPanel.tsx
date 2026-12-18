import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";

import { STATUS_LABEL } from "../api";
import { useInvitations } from "../data";
import { C, themed, useTheme } from "../theme";
import { Button, Card, Empty, fmtDate, Pill } from "../ui";

// Panneau « Mes invitations » (onglet Créer) : celles que j'ai achetées, à contrôler ou modifier.
export function InvitationsPanel() {
  useTheme();
  const { items, error, refreshing, refresh, loading } = useInvitations();
  if (loading) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center" }}><ActivityIndicator color={C.gold} /></View>;
  return (
    <FlatList
      style={{ backgroundColor: C.bg }}
      data={items ?? []}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.gold} />}
      ListHeaderComponent={error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
      ListEmptyComponent={
        <View style={{ gap: 12 }}>
          <Empty title="Aucune invitation" text="Choisissez un modèle pour créer votre première invitation." />
          <Button label="Voir les modèles" onPress={() => router.replace({ pathname: "/creer", params: { view: "new" } })} />
        </View>
      }
      renderItem={({ item }) => (
        <Card onPress={() => router.push(`/invitation/${item.id}`)} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.t} numberOfLines={1}>{item.title || "Sans titre"}</Text>
            <Text style={s.m} numberOfLines={1}>{fmtDate(item.date)}</Text>
            <Text style={s.m} numberOfLines={1}>{item.guestCount}/{item.guestLimit} invités · {item.rsvpCount} réponse(s)</Text>
          </View>
          <Pill label={STATUS_LABEL[item.status] ?? item.status} tone={item.status === "published" ? "ok" : "muted"} />
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Card>
      )}
    />
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  t: { color: C.text, fontSize: 15, fontWeight: "600" },
  m: { color: C.muted, fontSize: 12, marginTop: 2 },
}));
