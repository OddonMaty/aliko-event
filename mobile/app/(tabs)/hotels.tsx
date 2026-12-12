import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { openWeb } from "../../lib/data";
import { C, R, themed, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

// Hôtels : réservation sans paiement en ligne (Aliko Event confirme avec l'hôtel, le client paie sur place).
export default function Hotels() {
  useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Hôtels" subtitle="Réservez votre séjour" onSettings={() => router.push("/reglages")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 14 }}>
        <Pressable onPress={() => openWeb("/hotels", "Hôtels")} style={s.card}>
          <Ionicons name="bed-outline" size={26} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Trouver un hôtel</Text>
            <Text style={s.sub}>Parcourez les hôtels par ville, choisissez une chambre et envoyez votre demande.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </Pressable>
        <Pressable onPress={() => openWeb("/hotels/reservations", "Mes réservations")} style={s.card}>
          <Ionicons name="calendar-outline" size={26} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Mes réservations</Text>
            <Text style={s.sub}>Suivez vos demandes : en attente, confirmées ou annulées.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </Pressable>
        <Text style={s.note}>Aucun paiement en ligne : une fois la demande confirmée, vous réglez directement à l'hôtel.</Text>
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, padding: 16 },
  title: { color: C.text, fontSize: 16, fontWeight: "600" },
  sub: { color: C.muted, fontSize: 13, marginTop: 3 },
  note: { color: C.muted, fontSize: 12, textAlign: "center", paddingHorizontal: 12 },
}));
