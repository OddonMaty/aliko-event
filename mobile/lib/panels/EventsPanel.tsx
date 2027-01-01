import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useCatalog } from "../data";
import { EventRow } from "../event-cards";
import { requireAccount } from "../session";
import { C, R, themed, useTheme } from "../theme";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";

// Panneau Événements (onglet Explorer) : liste d'événements, affiche à gauche et infos à droite, filtrable par genre (achat de billets en ligne).
export function EventsPanel() {
  useTheme();
  const { t } = useI18n();
  const { catalog, error, reload } = useCatalog();
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState("");
  useEffect(() => { setKind(params.kind ?? ""); }, [params.kind]);

  const list = (catalog?.events ?? []).filter((e) => !kind || e.kind === kind);
  const kindLabel = (id: string) => catalog?.eventKinds.find((k) => k.id === id)?.label ?? "";

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {!catalog ? (
        error ? (
          <Pressable onPress={reload} style={{ padding: 24, alignItems: "center", gap: 6 }}>
            <Text style={{ color: C.bad }}>{error}</Text>
            <Text style={{ color: C.primary }}>{t("Réessayer")}</Text>
          </Pressable>
        ) : (
          <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
        )
      ) : (
        <>
          <View style={{ height: 44 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
              {[{ id: "", label: t("Tous", "All") }, ...catalog.eventKinds].map((k) => (
                <Pressable key={k.id || "all"} onPress={() => setKind(k.id)} style={[s.chip, kind === k.id && s.chipOn]}>
                  <Text style={[s.chipT, kind === k.id && { color: C.onPrimary }]} numberOfLines={1}>{k.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 12 }}>
            <View style={s.resHead}>
              <Text style={s.resT}>{kind ? (catalog.eventKinds.find((k) => k.id === kind)?.label ?? t("Événements")) : t("Événements")}</Text>
              <Text style={s.resN}>{list.length} {list.length > 1 ? t("résultats") : t("résultat")}</Text>
            </View>
            {list.length === 0 && <Text style={s.empty}>{t("Aucun événement pour le moment.")}</Text>}
            {list.map((e) => <EventRow key={e.id} event={e} kindLabel={kindLabel(e.kind)} />)}
            <Pressable onPress={async () => { if (await requireAccount("Connectez-vous pour créer un événement.", "/organisateur/nouveau")) router.push("/organisateur/nouveau"); }} style={s.sell} accessibilityRole="button">
              <Text style={s.sellT}>{t("Vous organisez un événement ?", "Organising an event?")}</Text>
              <Text style={s.sellS}>{t(`Vendez vos billets avec QR code d'entrée — commission : ${catalog.commission ?? "modique"}.`, `Sell your tickets with an entry QR code — commission: ${catalog.commission ?? "low"}.`)}</Text>
            </Pressable>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipT: { color: C.text, fontFamily: F.regular, fontSize: 13 },
  resHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  resT: { color: C.text, fontFamily: H.bold, fontSize: 20, flexShrink: 1 },
  resN: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  empty: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: "center", paddingVertical: 28 },
  sell: { marginTop: 6, padding: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.primary, gap: 2 },
  sellT: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  sellS: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
}));
