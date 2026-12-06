import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { usd } from "../../lib/api";
import { chooseTemplate } from "../../lib/actions";
import { Section, TemplateCard } from "../../lib/cards";
import { useCatalog } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Card, ScreenHeader } from "../../lib/ui";

// Invitations : les modèles par type d'événement, puis les tarifs.
export default function Invitations() {
  useTheme();
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ cat?: string }>();
  const [cat, setCat] = useState("");
  useEffect(() => { setCat(params.cat ?? ""); }, [params.cat]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Invitations" subtitle="Choisissez un modèle, payez, personnalisez" onSettings={() => router.push("/reglages")} />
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
          <ScrollView contentContainerStyle={{ paddingVertical: 14, paddingBottom: 28, gap: 24 }}>
            {catalog.categories.filter((c) => !cat || c.id === cat).map((c) => {
              const list = catalog.templates.filter((t) => t.categories.includes(c.id));
              if (!list.length) return null;
              return (
                <Section key={c.id} title={c.label} caption={c.tagline} grid={!!cat}>
                  {list.map((t) => (
                    <TemplateCard key={t.id} template={t} category={c.id} price={c.prices.essentiel} onPress={() => chooseTemplate(t.id, c.id, t.name)} />
                  ))}
                </Section>
              );
            })}

            <View style={{ gap: 10, paddingHorizontal: 16 }}>
              <Text style={s.h2}>Tarifs</Text>
              <Text style={s.muted}>Paiement unique, sans abonnement. Prix pour {catalog.baseGuests} invités ; le prix exact dépend du type d'événement.</Text>
              {catalog.tiers.map((t) => {
                const min = Math.min(...catalog.categories.map((c) => c.prices[t.id as "essentiel" | "standard" | "premium"]));
                return (
                  <Card key={t.id} style={{ gap: 6 }}>
                    <View style={s.priceRow}>
                      <Text style={s.itemT}>{t.label}</Text>
                      <Text style={s.price}>dès {usd(min)}</Text>
                    </View>
                    <Text style={s.muted}>{t.blurb}</Text>
                    {t.features.map((f) => (
                      <View key={f} style={s.feat}>
                        <Ionicons name="checkmark" size={14} color={C.gold} />
                        <Text style={s.featT} numberOfLines={1}>{f}</Text>
                      </View>
                    ))}
                  </Card>
                );
              })}
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipOn: { backgroundColor: C.gold, borderColor: C.gold },
  chipT: { color: C.text, fontSize: 13 },
  h2: { color: C.text, fontSize: 16, fontWeight: "700" },
  muted: { color: C.muted, fontSize: 12 },
  itemT: { color: C.text, fontSize: 15, fontWeight: "600" },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  price: { color: C.gold, fontSize: 15, fontWeight: "700" },
  feat: { flexDirection: "row", alignItems: "center", gap: 6 },
  featT: { color: C.text, fontSize: 12, flex: 1 },
}));
