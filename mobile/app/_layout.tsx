import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { C, ThemeProvider, useTheme } from "../lib/theme";

function Shell() {
  const { dark } = useTheme();
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.gold, headerTitleStyle: { color: C.text }, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="invitation/[id]" options={{ title: "Invitation" }} />
        <Stack.Screen name="web" options={{ title: "Aliko Event" }} />
        <Stack.Screen name="mes-invitations" options={{ title: "Mes invitations" }} />
        <Stack.Screen name="mes-billets" options={{ title: "Mes billets" }} />
        <Stack.Screen name="reglages" options={{ title: "Paramètres" }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
