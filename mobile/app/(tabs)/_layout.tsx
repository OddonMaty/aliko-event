import { Tabs } from "expo-router";

import { TabBar } from "../../lib/chrome";
import { useI18n } from "../../lib/i18n";
import { C, useTheme } from "../../lib/theme";

// Les 5 onglets de la Super-App (maquette) : Accueil, Explorer, Mes Pass, Créer, Profil.
export default function TabsLayout() {
  useTheme();
  const { t } = useI18n();
  return (
    <Tabs
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tabBar={(p) => <TabBar {...(p as any)} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: t("Accueil") }} />
      <Tabs.Screen name="explorer" options={{ title: t("Explorer") }} />
      <Tabs.Screen name="mes-pass" options={{ title: t("Mes Pass") }} />
      <Tabs.Screen name="creer" options={{ title: t("Créer") }} />
      <Tabs.Screen name="profil" options={{ title: t("Profil") }} />
      {/* Liste des invitations : reste dans les onglets (barre du bas toujours visible), sans icône propre. */}
      <Tabs.Screen name="mes-invitations" options={{ title: t("Invitations"), href: null }} />
    </Tabs>
  );
}
