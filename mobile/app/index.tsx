import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { api, clearToken, getToken } from "../lib/api";
import { C } from "../lib/theme";

export default function Index() {
  const [dest, setDest] = useState<"/login" | "/home" | null>(null);
  useEffect(() => {
    (async () => {
      if (!(await getToken())) return setDest("/login");
      try {
        await api("/api/m/me");
        setDest("/home");
      } catch (e) {
        // Jeton refusé : retour à la connexion. Hors-ligne : on garde la session.
        if ((e as { status?: number }).status === 401) await clearToken();
        setDest((e as { status?: number }).status === 401 ? "/login" : "/home");
      }
    })();
  }, []);
  if (!dest) return <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center" }}><ActivityIndicator color={C.gold} /></View>;
  return <Redirect href={dest} />;
}
