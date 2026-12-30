import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FONT_FILES } from "../lib/fonts";
import { I18nProvider, useI18n } from "../lib/i18n";
import { Intro } from "../lib/intro";
import { C, ThemeProvider, useTheme } from "../lib/theme";

function Shell() {
  const { dark } = useTheme();
  const { t } = useI18n();
  const [intro, setIntro] = useState(true);
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ animation: "slide_from_right", animationDuration: 260, headerStyle: { backgroundColor: C.bg }, headerTintColor: C.gold, headerTitleStyle: { color: C.text }, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="bienvenue" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="verification" options={{ headerShown: false }} />
        <Stack.Screen name="recherche" options={{ headerShown: false, animation: "slide_from_bottom" }} />
        <Stack.Screen name="modeles" />
        <Stack.Screen name="editeur/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="paiement" options={{ title: t("Paiement"), animation: "slide_from_bottom" }} />
        <Stack.Screen name="invitation/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="evenement/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="voyage/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="hotel/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="hotelier/index" options={{ headerShown: false }} />
        <Stack.Screen name="hotelier/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="organisateur/nouveau" options={{ headerShown: false }} />
        <Stack.Screen name="organisateur/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="organisateur/versements" options={{ headerShown: false }} />
        <Stack.Screen name="scanner/index" options={{ headerShown: false }} />
        <Stack.Screen name="scanner/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="compagnie/index" options={{ headerShown: false }} />
        <Stack.Screen name="compagnie/nouveau" options={{ headerShown: false }} />
        <Stack.Screen name="compagnie/equipe" options={{ headerShown: false }} />
        <Stack.Screen name="compagnie/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="embarquement/index" options={{ headerShown: false }} />
        <Stack.Screen name="embarquement/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="embarquement/manifeste/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="web" options={{ title: "Aliko Event" }} />
        <Stack.Screen name="favoris" options={{ headerShown: false }} />
        <Stack.Screen name="reglages" options={{ title: t("Paramètres") }} />
        <Stack.Screen name="supprimer-compte" options={{ title: t("Supprimer mon compte") }} />
      </Stack>
      {intro && <Intro onDone={() => setIntro(false)} />}
    </>
  );
}

export default function Layout() {
  // Si les polices échouent à charger, on affiche quand même l'app avec la police du système.
  const [loaded, error] = useFonts(FONT_FILES);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <Shell />
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
