import { Stack } from "expo-router";
import { View } from "react-native";

import { useI18n } from "../lib/i18n";
import { InvitationsPanel } from "../lib/panels/InvitationsPanel";
import { C, useTheme } from "../lib/theme";

// Toutes mes invitations (brouillons, publiées…).
export default function MesInvitations() {
  useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ title: t("Mes invitations") }} />
      <InvitationsPanel />
    </View>
  );
}
