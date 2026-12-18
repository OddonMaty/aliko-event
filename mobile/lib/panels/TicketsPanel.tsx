import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, API_URL, getToken, webUrl } from "../api";
import { useMyTickets } from "../data";
import { C, R, themed, useTheme } from "../theme";
import { Button, Empty } from "../ui";

const fmt = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lubumbashi" });

// Panneau Billets (onglet Mes Pass) : chaque billet payé avec son QR code d'entrée (à présenter à l'organisateur).
export function TicketsPanel() {
  useTheme();
  const { items, error, reload } = useMyTickets();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const seen = new Set<string>();

  function refund(orderId: string, free: boolean) {
    Alert.alert(
      free ? "Annuler cette commande ?" : "Annuler et être remboursé ?",
      "Les billets de cette commande ne seront plus valables.",
      [
        { text: "Garder mes billets", style: "cancel" },
        {
          text: "Annuler", style: "destructive",
          onPress: async () => {
            setBusy(orderId);
            try { await api(`/api/ticket-orders/${orderId}/refund`, { method: "POST" }); await reload(); }
            catch (e) { Alert.alert("Annulation impossible", e instanceof Error ? e.message : "Erreur réseau"); }
            finally { setBusy(null); }
          },
        },
      ],
    );
  }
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
        <Button label="Voir les événements" variant="ghost" onPress={() => router.replace({ pathname: "/explorer", params: { section: "events" } })} />
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      {items.map((k) => {
        const refunded = k.status === "refunded";
        const first = !!k.orderId && !seen.has(k.orderId);
        if (k.orderId) seen.add(k.orderId);
        return (
        <View key={k.code} style={s.card}>
          <Text style={s.title} numberOfLines={2}>{k.title}</Text>
          <Text style={s.sub}>{fmt(k.startsAt)}</Text>
          {!!(k.venue || k.city) && <Text style={s.sub}>{[k.venue, k.city].filter(Boolean).join(", ")}</Text>}
          <View style={s.qrWrap}>
            <Image source={{ uri: `${API_URL}/api/tickets/${k.code}/qr`, headers: { Authorization: `Bearer ${token}` } }} style={[s.qr, (k.status === "used" || refunded) && { opacity: 0.3 }]} />
          </View>
          <Text style={s.type}>{k.type}{k.holder ? ` · ${k.holder}` : ""}</Text>
          <Text style={[s.state, { color: k.status === "used" || refunded ? C.muted : C.ok }]}>{refunded ? (k.eventCancelled ? "Événement annulé — billet remboursé" : "Billet annulé — remboursé") : k.status === "used" ? "Déjà utilisé" : "Valable — présentez ce QR code à l'entrée"}</Text>
          <Text style={s.code}>{k.code}</Text>
          {!refunded && (
            <Pressable style={s.pdf} onPress={async () => { try { await Linking.openURL(await webUrl(`/api/tickets/${k.code}/pdf`)); } catch { /* réseau */ } }}>
              <Text style={s.pdfT}>Télécharger en PDF</Text>
            </Pressable>
          )}
          {first && k.canRefund && k.orderId && (
            <Pressable style={s.refund} disabled={busy === k.orderId} onPress={() => refund(k.orderId!, k.total === 0)}>
              {busy === k.orderId ? <ActivityIndicator color={C.bad} /> : <Text style={s.refundT}>{k.total === 0 ? "Annuler ma commande" : "Annuler et me faire rembourser"}</Text>}
            </Pressable>
          )}
        </View>
        );
      })}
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
  refund: { marginTop: 8, borderWidth: 1, borderColor: C.bad, borderRadius: R.btn, paddingVertical: 9, paddingHorizontal: 16 },
  refundT: { color: C.bad, fontSize: 13, fontWeight: "700" },
  pdfT: { color: C.gold, fontSize: 13, fontWeight: "700" },
}));
