import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { API_URL, usd } from "../../lib/api";
import { useCatalog } from "../../lib/data";
import { C, R } from "../../lib/theme";
import { Card, ScreenHeader } from "../../lib/ui";

// Accueil : les services (invitations par type d'événement), les affiches d'événements et les prix.
export default function Home() {
  const { catalog, error, reload } = useCatalog();

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Aliko Event" subtitle="Invitations et billets pour vos événements" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24, gap: 22 }}>
        {!catalog && !error && <ActivityIndicator color={C.gold} style={{ marginTop: 40 }} />}
        {!!error && !catalog && (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.gold }}>Réessayer</Text>
          </Pressable>
        )}

        {catalog && (
          <>
            <View style={{ gap: 10 }}>
              <Text style={s.h2}>Invitations</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
                {catalog.categories.map((c) => (
                  <Pressable key={c.id} style={s.cat} onPress={() => router.push({ pathname: "/modeles", params: { cat: c.id } })}>
                    <Image source={{ uri: `${API_URL}${c.photo}` }} style={s.catImg} />
                    <View style={s.catShade} />
                    <View style={s.catText}>
                      <Text style={s.catT} numberOfLines={1}>{c.label}</Text>
                      <Text style={s.catP}>dès {usd(c.prices.essentiel)}</Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View style={{ gap: 10, paddingHorizontal: 16 }}>
              <Text style={s.h2}>Affiches d'événements</Text>
              <Card style={s.promo}>
                <Ionicons name="ticket" size={26} color={C.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemT}>Concerts, soirées, conférences</Text>
                  <Text style={s.muted}>Les billets arrivent bientôt : réservez vos places depuis l'app.</Text>
                </View>
              </Card>
            </View>

            <View style={{ gap: 10, paddingHorizontal: 16 }}>
              <Text style={s.h2}>Tarifs</Text>
              <Text style={s.muted}>Paiement unique, sans abonnement. Prix pour {catalog.baseGuests} invités.</Text>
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
              <Pressable style={s.cta} onPress={() => router.push("/modeles")}>
                <Text style={s.ctaT}>Choisir un modèle</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  h2: { color: C.text, fontSize: 16, fontWeight: "700", paddingHorizontal: 16 },
  muted: { color: C.muted, fontSize: 12 },
  itemT: { color: C.text, fontSize: 15, fontWeight: "600" },
  cat: { width: 150, height: 190, borderRadius: R.card, overflow: "hidden", backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  catImg: { ...StyleSheet.absoluteFillObject },
  catShade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.38)" },
  catText: { position: "absolute", left: 10, right: 10, bottom: 10 },
  catT: { color: "#fff", fontSize: 15, fontWeight: "700" },
  catP: { color: C.gold, fontSize: 12, fontWeight: "600", marginTop: 2 },
  promo: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card2 },
  priceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  price: { color: C.gold, fontSize: 15, fontWeight: "700" },
  feat: { flexDirection: "row", alignItems: "center", gap: 6 },
  featT: { color: C.text, fontSize: 12, flex: 1 },
  cta: { backgroundColor: C.gold, borderRadius: R.btn, paddingVertical: 12, alignItems: "center", marginTop: 4 },
  ctaT: { color: C.bg, fontSize: 14, fontWeight: "700" },
});
