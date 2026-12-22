// Billets de voyage dans Mes Pass : même carte que les billets d'événement (en-tête verte, infos, QR code, référence).
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { api, API_URL, getToken } from "../api";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { C, themed, useTheme } from "../theme";
import { dayShort, hhmm, type MyTrip } from "../transport";

/** Billets de voyage payés, rafraîchis à chaque affichage de l'écran. */
export function useMyTrips() {
  const [items, setItems] = useState<MyTrip[]>([]);
  const load = useCallback(async () => {
    try { setItems((await api<{ tickets: MyTrip[] }>("/api/v1/transport/tickets")).tickets); } catch { /* le portefeuille d'événements affiche l'erreur réseau */ }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { items, reload: load };
}

/** Passé : embarqué, annulé/remboursé, ou parti depuis plus de 12 h. */
export const isPastTrip = (k: MyTrip) => k.status === "boarded" || k.status === "void" || k.orderStatus === "refunded" || new Date(k.departsAt).getTime() < Date.now() - 12 * 3600 * 1000;

export function TripTickets({ items, past }: { items: MyTrip[]; past: boolean }) {
  useTheme();
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
  const list = items.filter((k) => isPastTrip(k) === past);
  if (!token || list.length === 0) return null;
  return (
    <View style={{ gap: 18 }}>
      {list.map((k) => {
        const boarded = k.status === "boarded";
        const refunded = k.orderStatus === "refunded";
        return (
          <View key={k.code} style={s.card}>
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.eyebrow}>{k.mode === "boat" ? t("Billet de bateau") : t("Billet de bus")}</Text>
                <Text style={s.title} numberOfLines={2}>{k.fromCity} → {k.toCity}</Text>
              </View>
              <View style={s.headIcon}><Ionicons name={k.mode === "boat" ? "boat-outline" : "bus-outline"} size={26} color="#FFFFFF" /></View>
            </View>
            <View style={s.cols}>
              <Col label={t("Passager")} value={k.passenger} />
              <Col label={dayShort(k.departsAt)} value={hhmm(k.departsAt)} />
              <Col label={t("Classe")} value={k.className} accent />
            </View>
            <Text style={s.place} numberOfLines={2}>{k.vessel} · {k.company}{k.fromPlace ? ` · ${k.fromPlace}` : ""}</Text>
            <View style={s.qrBox}>
              <View style={s.qrWrap}>
                <Image source={{ uri: `${API_URL}/api/v1/transport/tickets/${k.code}/qr`, headers: { Authorization: `Bearer ${token}` } }} style={[s.qr, (boarded || refunded) && { opacity: 0.3 }]} />
              </View>
              <Text style={s.ref}>REF : {k.code}</Text>
            </View>
            <View style={s.dash} />
            <View style={s.foot}>
              <Text style={[s.footT, (boarded || refunded) && { color: C.muted }]}>
                {refunded ? (k.tripCancelled ? t("Départ annulé — billet remboursé") : t("Billet annulé — remboursé")) : boarded ? t("Déjà embarqué") : t("Présentez ce code QR à l'embarquement")}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Col({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={s.colL} numberOfLines={1}>{label}</Text>
      <Text style={[s.colV, accent && { color: C.primary }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 24, overflow: "hidden", shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  head: { backgroundColor: C.primary, padding: 18, flexDirection: "row", alignItems: "center", gap: 12 },
  eyebrow: { color: "#9FE3C6", fontFamily: F.semibold, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.6 },
  title: { color: "#FFFFFF", fontFamily: H.bold, fontSize: 21, lineHeight: 27, marginTop: 2 },
  headIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  cols: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 18 },
  colL: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  colV: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  place: { color: C.muted, fontFamily: F.regular, fontSize: 13, paddingHorizontal: 18, paddingTop: 10 },
  qrBox: { margin: 18, borderRadius: 20, borderWidth: 1, borderColor: C.border, alignItems: "center", paddingVertical: 16, gap: 10 },
  qrWrap: { backgroundColor: "#fff", padding: 10, borderRadius: 14 },
  qr: { width: 210, height: 210 },
  ref: { color: C.text, fontFamily: F.medium, fontSize: 13 },
  dash: { marginHorizontal: 18, borderTopWidth: 1, borderStyle: "dashed", borderColor: C.border },
  foot: { backgroundColor: C.card2, padding: 16, alignItems: "center", gap: 8, marginTop: 14 },
  footT: { color: C.text, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
}));
