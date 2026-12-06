import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, STATUS_LABEL } from "../../lib/api";
import { openWeb, useInvitations } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Card, fmtDate, Pill, ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

export default function Home() {
  const { items, error, refreshing, refresh, loading } = useInvitations();
  const [name, setName] = useState("");
  useEffect(() => {
    api<{ user: { name: string } }>("/api/m/me").then((r) => setName(r.user.name.split(" ")[0])).catch(() => {});
  }, []);

  const list = items ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = list.filter((i) => i.date && i.date >= today).sort((a, b) => (a.date! < b.date! ? -1 : 1)).slice(0, 3);
  const rsvps = list.reduce((n, i) => n + i.rsvpCount, 0);
  const guests = list.reduce((n, i) => n + i.guestCount, 0);

  const actions: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: "add-circle-outline", label: "Nouvelle invitation", onPress: () => openWeb("/modeles", "Nouvelle invitation") },
    { icon: "mail-outline", label: "Mes invitations", onPress: () => router.push("/invitations") },
    { icon: "ticket-outline", label: "Billets", onPress: () => router.push("/billets") },
    { icon: "globe-outline", label: "Ouvrir le site", onPress: () => openWeb("/", "Aliko Event") },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={name ? `Bonjour ${name}` : "Bonjour"} subtitle="Voici l'état de vos événements" />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.gold} />}
      >
        {!!error && <Text style={{ color: C.bad }}>{error}</Text>}

        <View style={s.stats}>
          <Stat value={list.length} label="Invitations" />
          <Stat value={guests} label="Invités" />
          <Stat value={rsvps} label="Réponses" />
        </View>

        <View style={s.grid}>
          {actions.map((a) => (
            <Pressable key={a.label} style={({ pressed }) => [s.action, pressed && { opacity: 0.75 }]} onPress={a.onPress}>
              <Ionicons name={a.icon} size={24} color={C.gold} />
              <Text style={s.actionT} numberOfLines={2}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.h2}>Prochains événements</Text>
          {loading && <ActivityIndicator color={C.gold} />}
          {!loading && upcoming.length === 0 && (
            <Card><Text style={s.muted}>Aucun événement à venir. Créez une invitation pour commencer.</Text></Card>
          )}
          {upcoming.map((i) => (
            <Card key={i.id} onPress={() => router.push(`/invitation/${i.id}`)} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.itemT} numberOfLines={1}>{i.title || "Sans titre"}</Text>
                <Text style={s.muted} numberOfLines={1}>{fmtDate(i.date)} · {i.rsvpCount} réponse(s)</Text>
              </View>
              <Pill label={STATUS_LABEL[i.status] ?? i.status} tone={i.status === "published" ? "ok" : "muted"} />
              <Ionicons name="chevron-forward" size={18} color={C.muted} />
            </Card>
          ))}
        </View>

        <Card onPress={() => router.push("/billets")} style={s.promo}>
          <Ionicons name="ticket" size={26} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={s.itemT}>Billetterie, bientôt</Text>
            <Text style={s.muted}>Réservez ou vendez des billets de concerts, soirées et conférences.</Text>
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statV}>{value}</Text>
      <Text style={s.statL} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, paddingVertical: 12, alignItems: "center" },
  statV: { color: C.gold, fontSize: 22, fontWeight: "700" },
  statL: { color: C.muted, fontSize: 12, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  action: { width: "48.5%", backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, padding: 14, gap: 8, minHeight: 84 },
  actionT: { color: C.text, fontSize: 13, fontWeight: "600" },
  h2: { color: C.text, fontSize: 15, fontWeight: "700" },
  muted: { color: C.muted, fontSize: 12 },
  itemT: { color: C.text, fontSize: 15, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  promo: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card2 },
});
