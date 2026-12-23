// Espace compagnie : mes départs (à venir et récents) avec ventes, création d'un départ, équipe d'embarquement.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, usd } from "../../lib/api";
import { CompanyBalance, CompanyTrip, MyCompany } from "../../lib/company";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { dayShort, delayLabel, hhmm } from "../../lib/transport";

export default function Compagnie() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<{ companies: MyCompany[]; trips: CompanyTrip[]; balances?: CompanyBalance[] } | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api("/api/v1/transport/company/trips")); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));
  const label = (st: CompanyTrip["status"]) => (st === "published" ? tr("En vente", "On sale") : st === "draft" ? tr("Brouillon", "Draft") : tr("Annulé", "Cancelled"));

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Mes départs", "My trips")}</Text>
          <Text style={s.hSub} numberOfLines={1}>{data?.companies.map((c) => c.name).join(", ") || tr("Espace compagnie", "Company space")}</Text>
        </View>
        {!!data?.companies.length && (
          <Pressable onPress={() => router.push("/compagnie/equipe")} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Équipe d'embarquement", "Boarding team")} style={s.hBtn}><Ionicons name="people-outline" size={23} color={C.primary} /></Pressable>
        )}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!data && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />}
        {!!error && <View style={{ gap: 10 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>}
        {data && data.companies.length === 0 && (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="boat-outline" size={28} color={C.primary} /></View>
            <Text style={s.emptyT}>{tr("Aucune compagnie rattachée à ce compte", "No company linked to this account")}</Text>
            <Text style={s.sub}>{tr("L'administration d'Aliko Event vous nomme gestionnaire de votre compagnie à partir de l'e-mail de votre compte.", "Aliko Event administration makes you manager of your company from your account email.")}</Text>
          </View>
        )}
        {data && data.companies.length > 0 && data.trips.length === 0 && (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Ionicons name="calendar-outline" size={28} color={C.primary} /></View>
            <Text style={s.emptyT}>{tr("Aucun départ pour le moment", "No trips yet")}</Text>
            <Text style={s.sub}>{tr("Créez un départ avec ses classes et ses prix : il apparaît dans la recherche des voyageurs dès qu'il est en vente.", "Create a trip with its classes and prices: it shows up in travellers' search as soon as it is on sale.")}</Text>
          </View>
        )}
        {data?.balances?.filter((b) => b.net > 0 || b.paid > 0).map((b) => (
          <View key={b.id} style={s.balance}>
            <Text style={s.balT}>{tr("Versements", "Payouts")}{data.companies.length > 1 ? ` · ${b.name}` : ""}</Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}><Text style={s.balV}>{usd(b.due)}</Text><Text style={s.sub}>{tr("À recevoir", "To receive")}</Text></View>
              <View style={{ flex: 1 }}><Text style={s.balV}>{usd(b.pending)}</Text><Text style={s.sub}>{tr("En attente", "Pending")}</Text></View>
              <View style={{ flex: 1 }}><Text style={s.balV}>{usd(b.paid)}</Text><Text style={s.sub}>{tr("Déjà versé", "Paid out")}</Text></View>
            </View>
            <Text style={s.sub}>{tr("Votre part (ventes moins commission) devient disponible quelques jours après le départ. Aliko Event consigne chaque versement.", "Your share (sales minus commission) becomes available a few days after departure. Aliko Event records each payout.")}</Text>
          </View>
        ))}
        {data?.trips.map((x) => (
          <Pressable key={x.id} onPress={() => router.push(`/compagnie/${x.id}`)} accessibilityRole="button" style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
            <View style={s.icon}><Ionicons name={x.mode === "boat" ? "boat-outline" : "bus-outline"} size={24} color={x.status === "cancelled" ? C.muted : C.primary} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.name} numberOfLines={1}>{x.fromCity} → {x.toCity}</Text>
              <Text style={s.sub} numberOfLines={1}>{x.vessel}{data.companies.length > 1 ? ` · ${x.company}` : ""}</Text>
              <Text style={s.sub} numberOfLines={1}>{dayShort(x.departsAt)} · {hhmm(x.departsAt)} · {tr(`${x.sold} / ${x.capacity} places`, `${x.sold} / ${x.capacity} seats`)} · {usd(x.grossUsdCents)}</Text>
              {x.delayMinutes > 0 && x.status === "published" && <Text style={[s.sub, { color: C.bad, fontFamily: F.semibold }]}>{tr("Retard", "Delay")} {delayLabel(x.delayMinutes)}</Text>}
            </View>
            <Text style={[s.badge, x.status === "published" && { color: C.onPrimary, backgroundColor: C.primary }]}>{label(x.status)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {!!data?.companies.length && (
        <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
          <Button label={tr("Nouveau départ", "New trip")} icon={<Ionicons name="add" size={20} color={C.onPrimary} />} onPress={() => router.push("/compagnie/nouveau")} style={{ flex: 1 }} />
        </View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 14 },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  name: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  badge: { color: C.muted, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 11, paddingHorizontal: 9, paddingVertical: 4, borderRadius: R.pill, overflow: "hidden" },
  balance: { backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 10, borderWidth: 1, borderColor: C.border },
  balT: { color: C.text, fontFamily: H.bold, fontSize: 15 },
  balV: { color: C.primary, fontFamily: H.extrabold, fontSize: 18 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 40, paddingHorizontal: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  emptyT: { color: C.text, fontFamily: H.bold, fontSize: 16, textAlign: "center" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
}));
