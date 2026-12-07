import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { openEvent } from "../../lib/actions";
import { PosterCard, Section } from "../../lib/cards";
import { openWeb, useCatalog } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

// Événements : concerts, soirées, festivals… par genre (achat de billets en ligne).
export default function Evenements() {
  useTheme();
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState("");
  useEffect(() => { setKind(params.kind ?? ""); }, [params.kind]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Événements" subtitle="Concerts, soirées, conférences" onSettings={() => router.push("/reglages")} />
      {!catalog ? (
        error ? (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.gold }}>Réessayer</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />
        )
      ) : (
        <>
          <View style={{ height: 44 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
              {[{ id: "", label: "Tous" }, ...catalog.eventKinds].map((k) => (
                <Pressable key={k.id || "all"} onPress={() => setKind(k.id)} style={[s.chip, kind === k.id && s.chipOn]}>
                  <Text style={[s.chipT, kind === k.id && { color: C.bg }]} numberOfLines={1}>{k.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <ScrollView contentContainerStyle={{ paddingVertical: 14, paddingBottom: 28, gap: 24 }}>
            <Pressable onPress={() => openWeb("/organisateur", "Espace organisateur")} style={s.sell}>
              <Text style={s.sellT}>Vous organisez un événement ?</Text>
              <Text style={s.sellS}>Vendez vos billets avec QR code d'entrée — commission de 6 % par billet (minimum 0,40 $ sous 5 $, 0,70 $ dès 5 $).</Text>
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
  sellT: { color: C.gold, fontSize: 14, fontWeight: "700" },
  sellS: { color: C.muted, fontSize: 12 },
  chipT: { color: C.text, fontSize: 13 },
}));
