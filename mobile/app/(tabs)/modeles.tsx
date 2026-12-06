import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { usd } from "../../lib/api";
import { openWeb, useCatalog } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Empty, ScreenHeader } from "../../lib/ui";

// Modèles : tous les designs, filtrables par type d'événement, avec le prix. Le choix, le paiement et la personnalisation se font ensuite.
export default function Modeles() {
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ cat?: string }>();
  const [cat, setCat] = useState<string>("");
  useEffect(() => { setCat(params.cat ?? ""); }, [params.cat]);

  const templates = useMemo(() => {
    if (!catalog) return [];
    return catalog.templates.filter((t) => !cat || t.categories.includes(cat));
  }, [catalog, cat]);

  const priceOf = (cats: string[]) => {
    if (!catalog) return 0;
    const ids = cat ? [cat] : cats;
    return Math.min(...catalog.categories.filter((c) => ids.includes(c.id)).map((c) => c.prices.essentiel));
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Modèles" subtitle="Choisissez, payez, personnalisez" />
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
              {[{ id: "", label: "Tous" }, ...catalog.categories].map((c) => (
                <Pressable key={c.id || "all"} onPress={() => setCat(c.id)} style={[s.chip, cat === c.id && s.chipOn]}>
                  <Text style={[s.chipT, cat === c.id && { color: C.bg }]} numberOfLines={1}>{c.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <FlatList
            data={templates}
            keyExtractor={(t) => t.id}
            numColumns={2}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{ padding: 16, gap: 14 }}
            ListEmptyComponent={<Empty title="Aucun modèle" text="Aucun modèle pour ce type d'événement." />}
            renderItem={({ item }) => {
              const target = cat || item.categories[0];
              return (
                <Pressable style={s.item} onPress={() => openWeb(`/modeles/${item.id}?categorie=${target}`, item.name)}>
                  <View style={[s.thumb, { backgroundColor: item.palette.bg, borderColor: item.palette.accent }]}>
                    <View style={[s.frame, { borderColor: item.palette.accent }]}>
                      <Text style={[s.thumbT, { color: item.palette.accent }]}>Aa</Text>
                      <View style={[s.line, { backgroundColor: item.palette.accent }]} />
                      <View style={[s.line, { backgroundColor: item.palette.fg, width: 36, opacity: 0.5 }]} />
                    </View>
                  </View>
                  <Text style={s.name} numberOfLines={1}>{item.name}</Text>
                  <Text style={s.price}>dès {usd(priceOf(item.categories))}</Text>
                </Pressable>
              );
            }}
          />
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipOn: { backgroundColor: C.gold, borderColor: C.gold },
  chipT: { color: C.text, fontSize: 13 },
  item: { flex: 1, gap: 4 },
  thumb: { aspectRatio: 3 / 4, borderRadius: R.card, borderWidth: 1, alignItems: "center", justifyContent: "center", padding: 10 },
  frame: { flex: 1, alignSelf: "stretch", borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center", gap: 8 },
  thumbT: { fontSize: 30, fontWeight: "600" },
  line: { height: 2, width: 52, borderRadius: 1 },
  name: { color: C.text, fontSize: 14, fontWeight: "600" },
  price: { color: C.gold, fontSize: 12, fontWeight: "600" },
});
