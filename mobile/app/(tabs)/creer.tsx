import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";

import { openWeb } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { AppText, Button, Card, Chip } from "../../lib/kit";
import { InvitationsPanel } from "../../lib/panels/InvitationsPanel";
import { TemplatesPanel } from "../../lib/panels/TemplatesPanel";
import { C, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

type View_ = "mine" | "new" | "events";

// Créer / Gérer : mes invitations, nouvelle invitation (modèles), espace organisateur d'événements.
export default function Creer() {
  useTheme();
  const { t } = useI18n();
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>("mine");
  useEffect(() => {
    if (params.view === "mine" || params.view === "new" || params.view === "events") setView(params.view);
  }, [params.view]);

  const items: { id: View_; label: string }[] = [
    { id: "mine", label: t("Mes invitations") },
    { id: "new", label: t("Nouvelle invitation") },
    { id: "events", label: t("Mes événements") },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={t("Créer et gérer")} subtitle={t("Invitations et événements")} onSettings={() => router.push("/reglages")} />
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
          {items.map((i) => <Chip key={i.id} label={i.label} selected={view === i.id} onPress={() => setView(i.id)} />)}
        </ScrollView>
      </View>
      {view === "mine" && <InvitationsPanel />}
      {view === "new" && <TemplatesPanel />}
      {view === "events" && (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          <Card style={{ gap: 10 }}>
            <Ionicons name="calendar-outline" size={26} color={C.primary} />
            <AppText variant="heading">{t("Vendez vos billets")}</AppText>
            <AppText variant="small" muted>{t("Publiez votre événement, vendez des billets avec QR code d'entrée et suivez vos ventes.")}</AppText>
            <Button label={t("Ouvrir l'espace organisateur")} onPress={() => openWeb("/organisateur", t("Espace organisateur"))} />
          </Card>
        </ScrollView>
      )}
    </View>
  );
}
