import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, View } from "react-native";

import { useI18n } from "../i18n";
import { AppText, Badge, Card } from "../kit";
import { C, themed, useTheme } from "../theme";

const LINES: { from: string; to: string; mode: string }[] = [
  { from: "Uvira", to: "Kalemie", mode: "Bateau" },
  { from: "Uvira", to: "Bukavu", mode: "Bus" },
  { from: "Bukavu", to: "Goma", mode: "Bus ou bateau" },
];

// Voyages : la billetterie bateau et bus arrive à l'étape 5 ; l'onglet annonce les lignes prévues.
export function TravelPanel() {
  useTheme();
  const { t } = useI18n();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Card style={{ gap: 8 }}>
        <Badge label={t("Bientôt")} tone="gold" />
        <AppText variant="heading">{t("Billets de bateau et de bus")}</AppText>
        <AppText variant="small" muted>{t("Achetez votre trajet dans l'app et présentez le QR code à l'embarquement.")}</AppText>
      </Card>
      {LINES.map((l) => (
        <Card key={l.from + l.to} style={s.row}>
          <Ionicons name={l.mode === "Bateau" ? "boat-outline" : "bus-outline"} size={24} color={C.primary} />
          <View style={{ flex: 1 }}>
            <AppText variant="label">{l.from} → {l.to}</AppText>
            <AppText variant="small" muted>{t(l.mode)}</AppText>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
}));
