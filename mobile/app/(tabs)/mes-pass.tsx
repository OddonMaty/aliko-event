import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { openWeb } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { AppText } from "../../lib/kit";
import { TicketsPanel } from "../../lib/panels/TicketsPanel";
import { C, R, themed, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

// Mes Pass : tous mes QR codes (billets d'événement aujourd'hui ; voyages et hôtels ensuite).
export default function MesPass() {
  useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={t("Mes Pass")} subtitle={t("Vos billets avec QR code")} onSettings={() => router.push("/reglages")} />
      <Pressable onPress={() => openWeb("/hotels/reservations", t("Mes réservations"))} style={s.row} accessibilityRole="button">
        <Ionicons name="bed-outline" size={20} color={C.primary} />
        <AppText variant="label" style={{ flex: 1 }}>{t("Mes réservations d'hôtel")}</AppText>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </Pressable>
      <TicketsPanel />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 16, marginBottom: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
}));
