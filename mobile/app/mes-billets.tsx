import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { API_URL, getToken, webUrl } from "../lib/api";
import { useMyTickets } from "../lib/data";
import { C, R, themed, useTheme } from "../lib/theme";
import { Button, Empty } from "../lib/ui";

const fmt = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lubumbashi" });

// Mes billets : chaque billet payé avec son QR code d'entrée (à présenter à l'organisateur).
export default function MesBillets() {
  useTheme();
  const { items, error, reload } = useMyTickets();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { getToken().then(setToken); }, []);

  if (!items || !token) {
    return (
      <View style={s.center}>
        {error ? <><Text style={{ color: C.bad }}>{error}</Text><Button label="Réessayer" variant="ghost" onPress={reload} /></> : <ActivityIndicator color={C.gold} />}
      </View>
    );
  }
  if (items.length === 0) {
    return (
      <View style={s.center}>
        <Empty title="Aucun billet pour le moment" text="Achetez un billet pour un événement : il apparaîtra ici avec son QR code." />
        <Button label="Voir les événements" variant="ghost" onPress={() => router.replace("/evenements")} />
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      {items.map((k) => (
        <View key={k.code} style={s.card}>
          <Text style={s.title} numberOfLines={2}>{k.title}</Text>
          <Text style={s.sub}>{fmt(k.startsAt)}</Text>
          {!!(k.venue || k.city) && <Text style={s.sub}>{[k.venue, k.city].filter(Boolean).join(", ")}</Text>}
          <View style={s.qrWrap}>
            <Image source={{ uri: `${API_URL}/api/tickets/${k.code}/qr`, headers: { Authorization: `Bearer ${token}` } }} style={[s.qr, k.status === "used" && { opacity: 0.35 }]} />
          </View>
          <Text style={s.type}>{k.type}{k.holder ? ` · ${k.holder}` : ""}</Text>
          <Text style={[s.state, { color: k.status === "used" ? C.muted : C.ok }]}>{k.status === "used" ? "Déjà utilisé" : "Valable — présentez ce QR code à l'entrée"}</Text>
          <Text style={s.code}>{k.code}</Text>
          <Pressable style={s.pdf} onPress={async () => { try { await Linking.openURL(await webUrl(`/api/tickets/${k.code}/pdf`)); } catch { /* réseau */ } }}>
            <Text style={s.pdfT}>Télécharger en PDF</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, justifyContent: "center", padding: 16, gap: 12 },
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, padding: 16, alignItems: "center", gap: 4 },
  title: { color: C.text, fontSize: 17, fontWeight: "700", textAlign: "center" },
  sub: { color: C.muted, fontSize: 13, textAlign: "center" },
  qrWrap: { backgroundColor: "#fff", padding: 10, borderRadius: 12, marginVertical: 12 },
  qr: { width: 220, height: 220 },
  type: { color: C.text, fontSize: 14, fontWeight: "600" },
  state: { fontSize: 13, textAlign: "center" },
  code: { color: C.muted, fontSize: 11, marginTop: 4 },
  pdf: { marginTop: 10, borderWidth: 1, borderColor: C.gold, borderRadius: R.btn, paddingVertical: 9, paddingHorizontal: 16 },
  pdfT: { color: C.gold, fontSize: 13, fontWeight: "700" },
}));
