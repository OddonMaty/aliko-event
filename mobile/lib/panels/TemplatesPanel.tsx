import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { usd } from "../api";
import { chooseTemplate } from "../actions";
import { Section, TemplateCard } from "../cards";
import { useCatalog } from "../data";
import { C, R, themed, useTheme } from "../theme";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { Card } from "../ui";

// Panneau « Nouvelle invitation » (onglet Créer) : les modèles par type d'événement, puis les tarifs.
export function TemplatesPanel() {
  useTheme();
  const { t: tr } = useI18n();
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ cat?: string }>();
  const [cat, setCat] = useState("");
  useEffect(() => { setCat(params.cat ?? ""); }, [params.cat]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {!catalog ? (
        error ? (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.gold }}>{tr("Réessayer")}</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />
        )
      ) : (
        <>
          <View style={{ height: 44 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
              {[{ id: "", label: tr("Tous", "All") }, ...catalog.categories].map((c) => (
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
              <Text style={s.h2}>{tr("Tarifs", "Pricing")}</Text>
              <Text style={s.muted}>{tr(`Paiement unique, sans abonnement. Prix pour ${catalog.baseGuests} invités ; le prix exact dépend du type d'événement.`, `One-time payment, no subscription. Price for ${catalog.baseGuests} guests; the exact price depends on the event type.`)}</Text>
              {catalog.tiers.map((t) => {
                const min = Math.min(...catalog.categories.map((c) => c.prices[t.id as "essentiel" | "standard" | "premium"]));
                return (
                  <Card key={t.id} style={{ gap: 6 }}>
                    <View style={s.priceRow}>
                      <Text style={s.itemT}>{t.label}</Text>
                      <Text style={s.price}>{tr("dès", "from")} {usd(min)}</Text>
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
  chipT: { color: C.text, fontFamily: F.regular, fontSize: 13 },
  h2: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  muted: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  itemT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  price: { color: C.gold, fontFamily: F.bold, fontSize: 15 },
  feat: { flexDirection: "row", alignItems: "center", gap: 6 },
  featT: { color: C.text, fontFamily: F.regular, fontSize: 12, flex: 1 },
}));
