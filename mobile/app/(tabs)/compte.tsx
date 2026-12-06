import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, clearToken } from "../../lib/api";
import { openWeb } from "../../lib/data";
import { C } from "../../lib/theme";
import { Card, ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

export default function Compte() {
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  useEffect(() => {
    api<{ user: { name: string; email: string } }>("/api/m/me").then((r) => setUser(r.user)).catch(() => {});
  }, []);

  const links: { icon: IconName; label: string; path: string }[] = [
    { icon: "document-text-outline", label: "Conditions d'utilisation", path: "/cgu" },
    { icon: "shield-checkmark-outline", label: "Confidentialité", path: "/confidentialite" },
    { icon: "return-down-back-outline", label: "Remboursement", path: "/remboursement" },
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
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12 }}>
        <Card style={s.profile}>
          <View style={s.avatar}><Text style={s.avatarT}>{(user?.name ?? "?").slice(0, 1).toUpperCase()}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>{user?.name ?? "…"}</Text>
            <Text style={s.mail} numberOfLines={1}>{user?.email ?? ""}</Text>
          </View>
        </Card>

        <Card style={{ padding: 0 }}>
          {links.map((l, i) => (
            <Pressable key={l.path} style={[s.link, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]} onPress={() => openWeb(l.path, l.label)}>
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

const s = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  avatarT: { color: C.bg, fontSize: 18, fontWeight: "800" },
  name: { color: C.text, fontSize: 16, fontWeight: "700" },
  mail: { color: C.muted, fontSize: 12, marginTop: 2 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  linkT: { flex: 1, color: C.text, fontSize: 14 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 12 },
  foot: { color: C.muted, fontSize: 11, textAlign: "center", marginTop: 8 },
});
