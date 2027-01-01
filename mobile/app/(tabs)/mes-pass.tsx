import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { AppHeader } from "../../lib/chrome";
import { useMyTickets } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { isPastTicket, TicketsPanel } from "../../lib/panels/TicketsPanel";
import { HotelBookings, isPastHotel, useMyHotelBookings } from "../../lib/panels/HotelBookings";
import { isPastTrip, TripTickets, useMyTrips } from "../../lib/panels/TripTickets";
import { C, themed, useTheme } from "../../lib/theme";
import { AuthGate } from "../../lib/session";

// Mes Pass & Billets (maquette) : onglets À venir / Passés, cartes avec QR code.
function MesPassInner() {
  useTheme();
  const { t } = useI18n();
  const { items, error, reload } = useMyTickets();
  const trips = useMyTrips();
  const hotels = useMyHotelBookings();
  const [past, setPast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const upcoming = (items ?? []).filter((k) => !isPastTicket(k)).length + trips.items.filter((k) => !isPastTrip(k)).length + hotels.items.filter((b) => !isPastHotel(b)).length;
  const done = (items ?? []).filter(isPastTicket).length + trips.items.filter(isPastTrip).length + hotels.items.filter(isPastHotel).length;
  const tripsNow = trips.items.filter((k) => isPastTrip(k) === past).length + hotels.items.filter((b) => isPastHotel(b) === past).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await Promise.all([reload(), trips.reload(), hotels.reload()]); setRefreshing(false); }} />}>
        <View style={s.titleRow}>
          <Text style={[s.h1, { flexShrink: 1 }]}>{t("Mes Pass & Billets")}</Text>
          {(items?.length ?? 0) + trips.items.length + hotels.items.length > 0 && (
            <View style={s.pill}><Ionicons name="cloud-done-outline" size={14} color={C.primary} /><Text style={s.pillT} numberOfLines={1}>{t("Disponible hors-ligne")}</Text></View>
          )}
        </View>
        <View style={s.seg}>
          <Pressable onPress={() => setPast(false)} style={[s.segItem, !past && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: !past }}>
            <Text style={[s.segT, !past && { color: C.onPrimary, fontFamily: F.bold }]}>{t("À venir")} ({upcoming})</Text>
          </Pressable>
          <Pressable onPress={() => setPast(true)} style={[s.segItem, past && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: past }}>
            <Text style={[s.segT, past && { color: C.onPrimary, fontFamily: F.bold }]}>{t("Passés")} ({done})</Text>
          </Pressable>
        </View>

        {!!error && items !== null && (
          <View style={s.offline} accessibilityRole="alert">
            <Ionicons name="cloud-offline-outline" size={20} color={C.bad} />
            <Text style={s.offlineT}>{t("Hors connexion : affichage des billets enregistrés sur ce téléphone.")}</Text>
          </View>
        )}

        <TicketsPanel items={items} error={error} reload={() => { reload(); trips.reload(); hotels.reload(); }} past={past} extra={<><TripTickets items={trips.items} past={past} refundHours={trips.refundHours} onChanged={() => { trips.reload(); reload(); }} /><HotelBookings items={hotels.items} past={past} onChanged={hotels.reload} /></>} extraCount={tripsNow} />

      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 26, lineHeight: 33 },
  seg: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.card2 },
  segItem: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 15 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: C.card2 },
  pillT: { color: C.primary, fontFamily: F.semibold, fontSize: 12 },
  offline: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#FDECEA" },
  offlineT: { flex: 1, color: C.bad, fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  rowIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  rowS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
}));

export default function MesPass() {
  const { t } = useI18n();
  return (
    <AuthGate icon="ticket-outline" title={t("Vos billets vous attendent")} text={t("Connectez-vous pour retrouver vos billets d'événement, vos billets de voyage et vos bons d'hôtel, même sans réseau.")}>
      <MesPassInner />
    </AuthGate>
  );
}
