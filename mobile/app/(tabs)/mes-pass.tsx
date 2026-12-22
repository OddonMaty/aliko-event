import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { AppHeader } from "../../lib/chrome";
import { openWeb, useMyTickets } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { isPastTicket, TicketsPanel } from "../../lib/panels/TicketsPanel";
import { isPastTrip, TripTickets, useMyTrips } from "../../lib/panels/TripTickets";
import { C, themed, useTheme } from "../../lib/theme";

// Mes Pass & Billets (maquette) : onglets À venir / Passés, cartes avec QR code.
export default function MesPass() {
  useTheme();
  const { t } = useI18n();
  const { items, error, reload } = useMyTickets();
  const trips = useMyTrips();
  const [past, setPast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const upcoming = (items ?? []).filter((k) => !isPastTicket(k)).length + trips.items.filter((k) => !isPastTrip(k)).length;
  const done = (items ?? []).filter(isPastTicket).length + trips.items.filter(isPastTrip).length;
  const tripsNow = trips.items.filter((k) => isPastTrip(k) === past).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await Promise.all([reload(), trips.reload()]); setRefreshing(false); }} />}>
        <Text style={s.h1}>{t("Mes Pass & Billets")}</Text>
        <View style={s.seg}>
          <Pressable onPress={() => setPast(false)} style={[s.segItem, !past && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: !past }}>
            <Text style={[s.segT, !past && { color: C.onPrimary, fontFamily: F.bold }]}>{t("À venir")} ({upcoming})</Text>
          </Pressable>
          <Pressable onPress={() => setPast(true)} style={[s.segItem, past && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: past }}>
            <Text style={[s.segT, past && { color: C.onPrimary, fontFamily: F.bold }]}>{t("Passés")} ({done})</Text>
          </Pressable>
        </View>

        <TicketsPanel items={items} error={error} reload={() => { reload(); trips.reload(); }} past={past} extra={<TripTickets items={trips.items} past={past} refundHours={trips.refundHours} onChanged={() => { trips.reload(); reload(); }} />} extraCount={tripsNow} />

        <Pressable onPress={() => openWeb("/hotels/reservations", t("Mes réservations"))} style={s.row} accessibilityRole="button">
          <View style={s.rowIcon}><Ionicons name="bed-outline" size={22} color={C.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowT}>{t("Mes réservations d'hôtel")}</Text>
            <Text style={s.rowS}>{t("Demandes et séjours confirmés")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 26, lineHeight: 33 },
  seg: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.card2 },
  segItem: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  rowIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  rowS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
}));
