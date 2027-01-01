import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { api, clearToken, getToken, isGuestChosen } from "../lib/api";
import { isOnboarded } from "../lib/onboarding";
import { C, useTheme } from "../lib/theme";

export default function Index() {
  useTheme();
  const [dest, setDest] = useState<"/login" | "/bienvenue" | "/(tabs)" | null>(null);
  useEffect(() => {
    (async () => {
      if (!(await getToken())) {
        if (await isGuestChosen()) return setDest("/(tabs)");
        return setDest((await isOnboarded()) ? "/login" : "/bienvenue");
      }
      try {
        await api("/api/v1/me");
        setDest("/(tabs)");
      } catch (e) {
        // Jeton refusé : retour à la connexion. Hors-ligne : on garde la session.
        if ((e as { status?: number }).status === 401) await clearToken();
        setDest((e as { status?: number }).status === 401 ? "/login" : "/(tabs)");
      }
    })();
  }, []);
  if (!dest) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center" }}><ActivityIndicator color={C.gold} /></View>;
  return <Redirect href={dest} />;
}
