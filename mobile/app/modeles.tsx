import { Stack } from "expo-router";
import { View } from "react-native";

import { useI18n } from "../lib/i18n";
import { TemplatesPanel } from "../lib/panels/TemplatesPanel";
import { C, useTheme } from "../lib/theme";

// Choisir un modèle d'invitation (depuis Créer).
export default function Modeles() {
  useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: t("Choisir un modèle") }} />
      <TemplatesPanel />
    </View>
  );
}
