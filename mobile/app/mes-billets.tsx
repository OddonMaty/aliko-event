import { router } from "expo-router";
import { View } from "react-native";

import { C, useTheme } from "../lib/theme";
import { Button, Empty } from "../lib/ui";

// Mes billets : les billets achetés apparaîtront ici dès l'ouverture de la billetterie.
export default function MesBillets() {
  useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center", padding: 16, gap: 12 }}>
      <Empty title="Aucun billet pour le moment" text="La billetterie arrive bientôt : vos billets achetés s'afficheront ici, avec leur QR code." />
      <Button label="Voir les événements" variant="ghost" onPress={() => router.replace("/evenements")} />
    </View>
  );
}
