import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { C } from "../lib/theme";

export default function Layout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.gold, headerTitleStyle: { color: C.text }, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="invitation/[id]" options={{ title: "Invitation" }} />
        <Stack.Screen name="web" options={{ title: "Aliko Event" }} />
        <Stack.Screen name="mes-invitations" options={{ title: "Mes invitations" }} />
        <Stack.Screen name="mes-billets" options={{ title: "Mes billets" }} />
      </Stack>
    </>
  );
}
