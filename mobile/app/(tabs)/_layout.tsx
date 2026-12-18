import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { F } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { C, useTheme } from "../../lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
// Onglet actif : icône pleine dans une pastille vert pâle (maquette).
const icon = (on: IconName, off: IconName) => ({ color, focused }: { color: string; focused: boolean }) => (
  <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: focused ? C.card2 : "transparent" }}>
    <Ionicons name={focused ? on : off} size={22} color={color} />
  </View>
);

// Les 5 onglets de la Super-App : Accueil, Explorer, Mes Pass, Créer/Gérer, Profil.
export default function TabsLayout() {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 11, fontFamily: F.semibold },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.border, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8) },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("Accueil"), tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="explorer" options={{ title: t("Explorer"), tabBarIcon: icon("compass", "compass-outline") }} />
      <Tabs.Screen name="mes-pass" options={{ title: t("Mes Pass"), tabBarIcon: icon("ticket", "ticket-outline") }} />
      <Tabs.Screen name="creer" options={{ title: t("Créer"), tabBarIcon: icon("add-circle", "add-circle-outline") }} />
      <Tabs.Screen name="profil" options={{ title: t("Profil"), tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
