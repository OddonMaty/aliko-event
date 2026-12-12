import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C, useTheme } from "../../lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];
const icon = (on: IconName, off: IconName) => ({ color, focused }: { color: string; focused: boolean }) => (
  <Ionicons name={focused ? on : off} size={22} color={color} />
);

export default function TabsLayout() {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.gold,
        tabBarInactiveTintColor: C.muted,
        tabBarLabelStyle: { fontSize: 11 },
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.border, height: 54 + insets.bottom, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 6) },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Accueil", tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="evenements" options={{ title: "Événements", tabBarIcon: icon("ticket", "ticket-outline") }} />
      <Tabs.Screen name="hotels" options={{ title: "Hôtels", tabBarIcon: icon("bed", "bed-outline") }} />
      <Tabs.Screen name="invitations" options={{ title: "Invitations", tabBarIcon: icon("mail", "mail-outline") }} />
      <Tabs.Screen name="compte" options={{ title: "Compte", tabBarIcon: icon("person", "person-outline") }} />
    </Tabs>
  );
}
