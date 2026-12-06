import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, clearToken, STATUS_LABEL } from "../../lib/api";
import { openWeb, useInvitations } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Card, fmtDate, Pill, ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Compte : mon profil, mon activité, les paramètres et la déconnexion.
export default function Compte() {
  const { items, refreshing, refresh } = useInvitations();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    api<{ user: { name: string; email: string } }>("/api/m/me").then((r) => setUser(r.user)).catch(() => {});
  }, []);

  const list = items ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = list.filter((i) => i.date && i.date >= today).sort((a, b) => (a.date! < b.date! ? -1 : 1)).slice(0, 3);
  const guests = list.reduce((n, i) => n + i.guestCount, 0);
  const rsvps = list.reduce((n, i) => n + i.rsvpCount, 0);

  const links: { icon: IconName; label: string; path: string }[] = [
    { icon: "document-text-outline", label: "Conditions d'utilisation", path: "/cgu" },
    { icon: "shield-checkmark-outline", label: "Confidentialité", path: "/confidentialite" },
    { icon: "return-down-back-outline", label: "Remboursement", path: "/remboursement" },
    { icon: "globe-outline", label: "Ouvrir le site Aliko Event", path: "/" },
  ];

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

        <Text style={s.h2}>Prochains événements</Text>
        {upcoming.length === 0 && <Card><Text style={s.mail}>Aucun événement à venir.</Text></Card>}
        {upcoming.map((i) => (
          <Card key={i.id} onPress={() => router.push(`/invitation/${i.id}`)} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.itemT} numberOfLines={1}>{i.title || "Sans titre"}</Text>
              <Text style={s.mail} numberOfLines={1}>{fmtDate(i.date)} · {i.rsvpCount} réponse(s)</Text>
            </View>
            <Pill label={STATUS_LABEL[i.status] ?? i.status} tone={i.status === "published" ? "ok" : "muted"} />
          </Card>
        ))}

        <Text style={s.h2}>Paramètres</Text>
        <Card style={{ padding: 0 }}>
          {links.map((l, idx) => (
            <Pressable key={l.path} style={[s.link, idx > 0 && { borderTopWidth: 1, borderTopColor: C.border }]} onPress={() => openWeb(l.path, l.label)}>
              <Ionicons name={l.icon} size={20} color={C.gold} />
              <Text style={s.linkT} numberOfLines={1}>{l.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={C.muted} />
            </Pressable>
          ))}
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

const s = StyleSheet.create({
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
  itemT: { color: C.text, fontSize: 15, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  linkT: { flex: 1, color: C.text, fontSize: 14 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 12 },
  foot: { color: C.muted, fontSize: 11, textAlign: "center", marginTop: 8 },
});
