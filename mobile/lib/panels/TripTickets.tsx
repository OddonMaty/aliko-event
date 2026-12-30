// Billets de voyage dans Mes Pass : même carte que les billets d'événement (en-tête verte, infos, QR code, référence).
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { api, getToken } from "../api";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { CachedQr } from "../offline";
import { cacheGet, cachePut } from "../offline-store";
import { C, themed, useTheme } from "../theme";
import { dayShort, delayLabel, hhmm, hhmmPlus, type MyTrip } from "../transport";

/** Billets de voyage payés, rafraîchis à chaque affichage de l'écran. */
export function useMyTrips() {
  const [items, setItems] = useState<MyTrip[]>([]);
  const [refundHours, setRefundHours] = useState(0);
  useEffect(() => { cacheGet<{ tickets: MyTrip[]; refundHours: number }>("trips").then((c) => { if (c) { setItems((cur) => (cur.length ? cur : c.tickets)); setRefundHours((h) => h || c.refundHours); } }); }, []);
  const load = useCallback(async () => {
    try { const r = await api<{ tickets: MyTrip[]; refundHours?: number }>("/api/v1/transport/tickets"); setItems(r.tickets); setRefundHours(r.refundHours ?? 0); cachePut("trips", { tickets: r.tickets, refundHours: r.refundHours ?? 0 }); } catch { /* le portefeuille d'événements affiche l'erreur réseau */ }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { items, reload: load, refundHours };
}

/** Passé : embarqué, annulé/remboursé, ou parti depuis plus de 12 h. */
export const isPastTrip = (k: MyTrip) => k.status === "boarded" || k.status === "void" || k.orderStatus === "refunded" || new Date(k.departsAt).getTime() < Date.now() - 12 * 3600 * 1000;

export function TripTickets({ items, past, refundHours = 0, onChanged }: { items: MyTrip[]; past: boolean; refundHours?: number; onChanged?: () => void }) {
  useTheme();
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
  const list = items.filter((k) => isPastTrip(k) === past);
  // Le serveur dit si l'annulation est encore possible (date limite, ou retard de 2 h et plus) ; on ne la propose que sur la première carte de la commande.
  const canCancel = (k: MyTrip) => k.canRefund && list.find((x) => x.orderId === k.orderId) === k;
  const askCancel = (k: MyTrip) => {
    const n = items.filter((x) => x.orderId === k.orderId).length;
    Alert.alert(
      t("Annuler cette réservation ?", "Cancel this booking?"),
      t(`Les ${n} billet(s) de cette commande seront annulés et remboursés. Vous serez contacté pour la restitution de l'argent.`, `The ${n} ticket(s) in this order will be cancelled and refunded. You will be contacted to get your money back.`),
      [
        { text: t("Garder mes billets", "Keep my tickets"), style: "cancel" },
        { text: t("Annuler et être remboursé", "Cancel and get a refund"), style: "destructive", onPress: async () => {
          try { await api(`/api/v1/transport/orders/${k.orderId}/refund`, { method: "POST" }); onChanged?.(); }
          catch (e) { Alert.alert(t("Annulation impossible", "Could not cancel"), e instanceof Error ? e.message : "Erreur"); }
        } },
      ],
    );
  };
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
            {k.delayMinutes > 0 && !boarded && !refunded && (
              <View style={s.delayBox}>
                <Ionicons name="time-outline" size={18} color={C.bad} />
                <Text style={s.delayT}>{t("Retard d'environ", "Delay of about")} {delayLabel(k.delayMinutes)} · {t("nouveau départ vers", "new departure around")} {hhmmPlus(k.departsAt, k.delayMinutes)}{k.delayNote ? `\n${k.delayNote}` : ""}</Text>
              </View>
            )}
            <View style={s.qrBox}>
              <View style={s.qrWrap}>
                <CachedQr path={`/api/v1/transport/tickets/${k.code}/qr`} id={`trip-${k.code}`} token={token} style={[s.qr, (boarded || refunded) && { opacity: 0.3 }]} />
              </View>
              <Text style={s.ref}>REF : {k.code}</Text>
            </View>
            <View style={s.dash} />
            <View style={s.foot}>
              <Text style={[s.footT, (boarded || refunded) && { color: C.muted }]}>
                {refunded ? (k.tripCancelled ? t("Départ annulé — billet remboursé") : t("Billet annulé — remboursé")) : boarded ? t("Déjà embarqué") : t("Présentez ce code QR à l'embarquement")}
              </Text>
              {canCancel(k) && (
                <Pressable onPress={() => askCancel(k)} hitSlop={8} accessibilityRole="button"><Text style={s.cancelT}>{t("Annuler et être remboursé", "Cancel and get a refund")}</Text></Pressable>
              )}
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
  delayBox: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 18, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: "#FDECEA" },
  delayT: { flex: 1, color: C.bad, fontFamily: F.semibold, fontSize: 13, lineHeight: 18 },
  cancelT: { color: C.bad, fontFamily: F.semibold, fontSize: 14, textDecorationLine: "underline" },
  footT: { color: C.text, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
}));
