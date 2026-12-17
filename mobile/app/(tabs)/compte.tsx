import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, clearToken } from "../../lib/api";
import { openWeb, useInvitations, useMyTickets } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Card, ScreenHeader } from "../../lib/ui";

// Compte : mon profil, mon activité, mes achats et la déconnexion.
export default function Compte() {
  useTheme();
  const { items, refreshing, refresh } = useInvitations();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    api<{ user: { name: string; email: string } }>("/api/v1/me").then((r) => setUser(r.user)).catch(() => {});
  }, []);

  const { items: tickets } = useMyTickets();
  const list = items ?? [];
  const guests = list.reduce((n, i) => n + i.guestCount, 0);
  const rsvps = list.reduce((n, i) => n + i.rsvpCount, 0);

  function logout() {
    Alert.alert("Déconnexion", "Voulez-vous vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Se déconnecter", style: "destructive", onPress: async () => { await clearToken(); router.replace("/login"); } },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Compte" />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.gold} />}
      >
        <Card style={s.profile}>
          <View style={s.avatar}><Text style={s.avatarT}>{(user?.name ?? "?").slice(0, 1).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>Bonjour {user?.name?.split(" ")[0] ?? ""}</Text>
            <Text style={s.mail} numberOfLines={1}>{user?.email ?? ""}</Text>
          </View>
        </Card>

        <View style={s.stats}>
          <Stat value={list.length} label="Invitations" />
          <Stat value={guests} label="Invités" />
          <Stat value={rsvps} label="Réponses" />
        </View>

        <Text style={s.h2}>Mes achats</Text>
        <Card style={{ padding: 0 }}>
          <Pressable style={s.link} onPress={() => router.push("/mes-invitations")}>
            <Ionicons name="mail-outline" size={20} color={C.gold} />
            <Text style={s.linkT} numberOfLines={1}>Mes invitations</Text>
            <Text style={s.count}>{list.length}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>
          <Pressable style={[s.link, { borderTopWidth: 1, borderTopColor: C.border }]} onPress={() => router.push("/mes-billets")}>
            <Ionicons name="ticket-outline" size={20} color={C.gold} />
            <Text style={s.linkT} numberOfLines={1}>Mes billets</Text>
            <Text style={s.count}>{tickets?.length ?? 0}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>
        </Card>

        <Text style={s.h2}>Organisateur</Text>
        <Card style={{ padding: 0 }}>
          <Pressable style={s.link} onPress={() => openWeb("/organisateur", "Espace organisateur")}>
            <Ionicons name="calendar-outline" size={20} color={C.gold} />
            <Text style={s.linkT} numberOfLines={1}>Mes événements et ventes de billets</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>
        </Card>

        <Pressable style={s.logout} onPress={logout}>
          <Ionicons name="log-out-outline" size={20} color={C.bad} />
          <Text style={{ color: C.bad, fontWeight: "600" }}>Se déconnecter</Text>
        </Pressable>

        <Text style={s.foot}>Aliko Event · Build by Sao Tech Agency</Text>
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

const s = themed(() => StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  avatarT: { color: C.bg, fontSize: 18, fontWeight: "800" },
  name: { color: C.text, fontSize: 16, fontWeight: "700" },
  mail: { color: C.muted, fontSize: 12, marginTop: 2 },
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, paddingVertical: 12, alignItems: "center" },
  statV: { color: C.gold, fontSize: 22, fontWeight: "700" },
  statL: { color: C.muted, fontSize: 12, marginTop: 2 },
  h2: { color: C.text, fontSize: 15, fontWeight: "700", marginTop: 4 },
  count: { color: C.gold, fontSize: 14, fontWeight: "700" },
  link: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  linkT: { flex: 1, color: C.text, fontSize: 14 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 12 },
  foot: { color: C.muted, fontSize: 11, textAlign: "center", marginTop: 8 },
}));
