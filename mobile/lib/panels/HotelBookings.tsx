// Réservations d'hôtel dans Mes Pass : demande, confirmation, refus, annulation ; bon avec QR une fois confirmée.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { api, getToken } from "../api";
import { toIso } from "../editor/types";
import { F, H } from "../fonts";
import { dayMonth, type MyHotelBooking } from "../hotels";
import { useI18n } from "../i18n";
import { CachedQr } from "../offline";
import { cacheGet, cachePut } from "../offline-store";
import { C, themed, useTheme } from "../theme";
import { price } from "../transport";

export function useMyHotelBookings() {
  const [items, setItems] = useState<MyHotelBooking[]>([]);
  useEffect(() => { cacheGet<MyHotelBooking[]>("hotel-bookings").then((c) => { if (c) setItems((cur) => (cur.length ? cur : c)); }); }, []);
  const load = useCallback(async () => {
    try { const r = await api<{ bookings: MyHotelBooking[] }>("/api/v1/hotels/bookings"); setItems(r.bookings); cachePut("hotel-bookings", r.bookings); } catch { /* le portefeuille d'événements affiche l'erreur réseau */ }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { items, reload: load };
}

/** Passé : refusée, annulée, ou séjour terminé. */
export const isPastHotel = (b: MyHotelBooking) => b.status === "declined" || b.status === "cancelled" || b.checkOut < toIso(new Date());

export function HotelBookings({ items, past, onChanged }: { items: MyHotelBooking[]; past: boolean; onChanged?: () => void }) {
  useTheme();
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => { getToken().then(setToken); }, []);
  const list = items.filter((b) => isPastHotel(b) === past);
  if (list.length === 0) return null;

  const label: Record<string, string> = { pending: t("En attente de confirmation"), confirmed: t("Confirmée"), declined: t("Refusée"), cancelled: t("Annulée") };
  const ask = (b: MyHotelBooking) => Alert.alert(
    t("Annuler cette réservation ?", "Cancel this booking?"),
    b.status === "confirmed" ? t("L'hôtel sera prévenu de l'annulation.", "The hotel will be told about the cancellation.") : t("Votre demande sera retirée.", "Your request will be withdrawn."),
    [
      { text: t("Garder", "Keep"), style: "cancel" },
      { text: t("Annuler la réservation", "Cancel booking"), style: "destructive", onPress: async () => {
        try { await api(`/api/v1/hotels/bookings/${b.id}/cancel`, { method: "POST" }); onChanged?.(); }
        catch (e) { Alert.alert(t("Annulation impossible", "Could not cancel"), e instanceof Error ? e.message : "Erreur"); }
      } },
    ],
  );

  return (
    <View style={{ gap: 18 }}>
      {list.map((b) => {
        const ok = b.status === "confirmed";
        const dead = b.status === "declined" || b.status === "cancelled";
        return (
          <View key={b.id} style={s.card}>
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.eyebrow}>{ok ? t("Bon de réservation") : t("Réservation d'hôtel")}</Text>
                <Text style={s.title} numberOfLines={2}>{b.hotel}</Text>
                <Text style={s.sub} numberOfLines={1}>{b.city}</Text>
              </View>
              <View style={s.headIcon}><Ionicons name="bed-outline" size={26} color="#FFFFFF" /></View>
            </View>
            <View style={s.pill}>
              <Ionicons name={ok ? "checkmark-circle" : dead ? "close-circle" : "time-outline"} size={16} color={dead ? C.bad : C.primary} />
              <Text style={[s.pillT, dead && { color: C.bad }]}>{label[b.status] ?? b.status}</Text>
            </View>
            <View style={s.cols}>
              <Col label={t("Arrivée")} value={dayMonth(b.checkIn)} />
              <Col label={t("Départ")} value={dayMonth(b.checkOut)} />
              <Col label={t("Personnes")} value={`${b.guests} · ${b.nights} ${t("nuit(s)")}`} accent />
            </View>
            {(b.room || b.estimatedUsdCents > 0) && (
              <Text style={s.place} numberOfLines={2}>{[b.room, b.estimatedUsdCents > 0 ? `${t("estimation")} ${price(b.estimatedUsdCents)}` : ""].filter(Boolean).join(" · ")}</Text>
            )}
            {!!b.hotelNote && b.status !== "pending" && (
              <View style={s.msg}><Ionicons name="chatbubble-ellipses-outline" size={18} color={C.primary} /><Text style={s.msgT}>{b.hotelNote}</Text></View>
            )}
            {ok && !!b.address && <Text style={s.place}>{b.address}</Text>}
            {ok && token && (
              <View style={s.qrBox}>
                <View style={s.qrWrap}><CachedQr path={`/api/v1/hotels/bookings/${b.id}/qr`} id={`hotel-${b.id}`} token={token} style={s.qr} /></View>
                <Text style={s.ref}>REF : {b.reference}</Text>
              </View>
            )}
            {!ok && <Text style={[s.place, { paddingBottom: 4 }]}>REF : {b.reference}</Text>}
            <View style={s.foot}>
              <Text style={[s.footT, dead && { color: C.muted }]}>
                {ok ? t("Présentez ce bon à la réception. Le séjour se règle sur place.") : b.status === "pending" ? t("Nous confirmons avec l'hôtel, vous serez prévenu.") : b.status === "declined" ? t("L'hôtel n'a pas pu confirmer ce séjour.") : t("Réservation annulée.")}
              </Text>
              {(b.status === "pending" || ok) && !past && (
                <Pressable onPress={() => ask(b)} hitSlop={8} accessibilityRole="button"><Text style={s.cancelT}>{t("Annuler la réservation", "Cancel booking")}</Text></Pressable>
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
  sub: { color: "#D5F2E5", fontFamily: F.regular, fontSize: 13, marginTop: 2 },
  headIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginHorizontal: 18, marginTop: 14, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: C.card2 },
  pillT: { color: C.primary, fontFamily: F.bold, fontSize: 13 },
  cols: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 16 },
  colL: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  colV: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  place: { color: C.muted, fontFamily: F.regular, fontSize: 13, paddingHorizontal: 18, paddingTop: 10 },
  msg: { flexDirection: "row", gap: 8, alignItems: "flex-start", marginHorizontal: 18, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: C.card2 },
  msgT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  qrBox: { margin: 18, borderRadius: 20, borderWidth: 1, borderColor: C.border, alignItems: "center", paddingVertical: 16, gap: 10 },
  qrWrap: { backgroundColor: "#fff", padding: 10, borderRadius: 14 },
  qr: { width: 190, height: 190 },
  ref: { color: C.text, fontFamily: F.medium, fontSize: 13 },
  foot: { backgroundColor: C.card2, padding: 16, alignItems: "center", gap: 8, marginTop: 14 },
  cancelT: { color: C.bad, fontFamily: F.semibold, fontSize: 14, textDecorationLine: "underline" },
  footT: { color: C.text, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
}));
