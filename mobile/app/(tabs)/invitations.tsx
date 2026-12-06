import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { STATUS_LABEL } from "../../lib/api";
import { useInvitations } from "../../lib/data";
import { C } from "../../lib/theme";
import { Card, Empty, fmtDate, Pill, ScreenHeader } from "../../lib/ui";

// Invitations : celles que j'ai achetées, à gérer (invités, réponses, publication).
export default function Invitations() {
  const { items, error, refreshing, refresh, loading } = useInvitations();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader
        title="Mes invitations"
        subtitle={items ? `${items.length} au total` : undefined}
        right={
          <Pressable style={s.add} onPress={() => router.push("/modeles")} accessibilityLabel="Choisir un modèle">
            <Ionicons name="add" size={22} color={C.bg} />
          </Pressable>
        }
      />
      {loading ? (
        <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.gold} />}
          ListHeaderComponent={error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
          ListEmptyComponent={<Empty title="Aucune invitation" text="Choisissez un modèle pour créer votre première invitation." />}
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/invitation/${item.id}`)} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.t} numberOfLines={1}>{item.title || "Sans titre"}</Text>
                <Text style={s.m} numberOfLines={1}>{fmtDate(item.date)}</Text>
                <Text style={s.m} numberOfLines={1}>{item.guestCount}/{item.guestLimit} invités · {item.rsvpCount} réponse(s)</Text>
              </View>
              <Pill label={STATUS_LABEL[item.status] ?? item.status} tone={item.status === "published" ? "ok" : "muted"} />
            </Card>
          )}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  add: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  t: { color: C.text, fontSize: 15, fontWeight: "600" },
  m: { color: C.muted, fontSize: 12, marginTop: 2 },
});
