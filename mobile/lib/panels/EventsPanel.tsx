import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { openEvent } from "../actions";
import { PosterCard, Section } from "../cards";
import { useCatalog } from "../data";
import { C, R, themed, useTheme } from "../theme";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";

// Panneau Événements (onglet Explorer) : concerts, soirées, festivals… par genre (achat de billets en ligne).
export function EventsPanel() {
  useTheme();
  const { t } = useI18n();
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState("");
  useEffect(() => { setKind(params.kind ?? ""); }, [params.kind]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {!catalog ? (
        error ? (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.gold }}>{t("Réessayer")}</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />
        )
      ) : (
        <>
          <View style={{ height: 44 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
              {[{ id: "", label: t("Tous", "All") }, ...catalog.eventKinds].map((k) => (
                <Pressable key={k.id || "all"} onPress={() => setKind(k.id)} style={[s.chip, kind === k.id && s.chipOn]}>
                  <Text style={[s.chipT, kind === k.id && { color: C.bg }]} numberOfLines={1}>{k.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <ScrollView contentContainerStyle={{ paddingVertical: 14, paddingBottom: 28, gap: 24 }}>
            <Pressable onPress={() => router.push("/organisateur/nouveau")} style={s.sell}>
              <Text style={s.sellT}>{t("Vous organisez un événement ?", "Organising an event?")}</Text>
              <Text style={s.sellS}>{t(`Vendez vos billets avec QR code d'entrée — commission : ${catalog.commission ?? "modique"}.`, `Sell your tickets with an entry QR code — commission: ${catalog.commission ?? "low"}.`)}</Text>
            </Pressable>
            {catalog.eventKinds.filter((k) => !kind || k.id === kind).map((k) => {
              const list = catalog.events.filter((e) => e.kind === k.id);
              if (!list.length) return null;
              return (
                <Section key={k.id} title={k.label} grid={!!kind}>
                  {list.map((e) => <PosterCard key={e.id} event={e} onPress={() => openEvent(e)} />)}
                </Section>
              );
            })}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipOn: { backgroundColor: C.gold, borderColor: C.gold },
  sell: { marginHorizontal: 16, padding: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.gold, gap: 2 },
  sellT: { color: C.gold, fontFamily: F.bold, fontSize: 14 },
  sellS: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  chipT: { color: C.text, fontFamily: F.regular, fontSize: 13 },
}));
