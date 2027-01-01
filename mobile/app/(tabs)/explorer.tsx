import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";

import { useI18n } from "../../lib/i18n";
import { Chip } from "../../lib/kit";
import { EventsPanel } from "../../lib/panels/EventsPanel";
import { HotelsPanel } from "../../lib/panels/HotelsPanel";
import { TemplatesPanel } from "../../lib/panels/TemplatesPanel";
import { TravelPanel } from "../../lib/panels/TravelPanel";
import { C, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

type Section = "invitations" | "events" | "hotels" | "travel";

// Explorer : les 4 services de l'app — invitations (modèles), événements (billets), hôtels, voyages.
export default function Explorer() {
  useTheme();
  const { t } = useI18n();
  const params = useLocalSearchParams<{ section?: string; city?: string; from?: string; mode?: string; date?: string; out?: string }>();
  const [section, setSection] = useState<Section>("events");
  useEffect(() => {
    if (params.section === "invitations" || params.section === "events" || params.section === "hotels" || params.section === "travel") setSection(params.section);
  }, [params.section]);

  const items: { id: Section; label: string }[] = [
    { id: "invitations", label: t("Invitations") },
    { id: "events", label: t("Événements") },
    { id: "hotels", label: t("Hôtels") },
    { id: "travel", label: t("Voyages") },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={t("Explorer")} subtitle={t("Invitations, événements, hôtels et voyages")} />
      <View style={{ height: 52 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
          {items.map((i) => <Chip key={i.id} label={i.label} selected={section === i.id} onPress={() => setSection(i.id)} />)}
        </ScrollView>
      </View>
      {section === "invitations" && <TemplatesPanel />}
      {section === "events" && <EventsPanel />}
      {section === "hotels" && <HotelsPanel key={`h-${params.city ?? ""}-${params.date ?? ""}`} city={params.city} checkIn={params.date} checkOut={params.out} />}
      {section === "travel" && <TravelPanel key={`t-${params.from ?? ""}-${params.city ?? ""}-${params.mode ?? ""}-${params.date ?? ""}`} to={params.city} from={params.from} mode={params.mode} date={params.date} />}
    </View>
  );
}
