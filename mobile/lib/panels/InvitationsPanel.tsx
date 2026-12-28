import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";

import { STATUS_LABEL } from "../api";
import { useInvitations } from "../data";
import { C, themed, useTheme } from "../theme";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { Button, Card, Empty, fmtDate, Pill } from "../ui";

// Panneau « Mes invitations » (onglet Créer) : celles que j'ai achetées, à contrôler ou modifier.
export function InvitationsPanel() {
  useTheme();
  const { t } = useI18n();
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
          <Empty title={t("Aucune invitation", "No invitations yet")} text={t("Choisissez un modèle pour créer votre première invitation.", "Pick a template to create your first invitation.")} />
          <Button label={t("Voir les modèles", "Browse templates")} onPress={() => router.push("/modeles")} />
        </View>
      }
      renderItem={({ item }) => (
        <Card onPress={() => router.push(`/invitation/${item.id}`)} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.t} numberOfLines={1}>{item.title || t("Sans titre", "Untitled")}</Text>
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
  t: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  m: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
}));
