// Réservation d'un voyage (maquette « manifeste_passagers ») : étape 2 « Passager » — infos du manifeste, total, paiement.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Field } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { cdf, dayLong, duration, emptyPassenger, fc, hhmm, ID_TYPES, price, withCountry, type PassengerForm, type TripData } from "../../lib/transport";
import { requireAccount } from "../../lib/session";

export default function Voyage() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const me = useMe();
  const { id, classId, n } = useLocalSearchParams<{ id: string; classId: string; n?: string }>();
  const count = Math.max(1, Math.min(6, Number(n) || 1));
  const [d, setD] = useState<TripData | null>(null);
  const [error, setError] = useState("");
  const [pax, setPax] = useState<PassengerForm[]>(() => Array.from({ length: count }, () => emptyPassenger()));
  const [currency, setCurrency] = useState<"USD" | "CDF">("USD");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Record<number, boolean>>({});

  useEffect(() => {
    api<TripData>(`/api/v1/transport/trips/${id}`).then(setD).catch((e) => setError(e instanceof Error ? e.message : "Erreur réseau"));
  }, [id]);
  const myName = me?.name;
  useEffect(() => {
    if (myName) setPax((p) => p.map((x, i) => (i === 0 && !x.fullName ? { ...x, fullName: myName } : x)));
  }, [myName]);

  const cls = useMemo(() => d?.trip.classes.find((c) => c.id === classId), [d, classId]);
  const total = (cls?.priceUsdCents ?? 0) * count;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/explorer"));
  const set = (i: number, patch: Partial<PassengerForm>) => setPax((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  if (!d || !cls) {
    return (
      <View style={[s.root, { justifyContent: "center", padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        {error || (d && !cls) ? (
          <View style={{ gap: 12 }}>
            <Text style={s.err}>{error || tr("Cette classe n'existe plus.")}</Text>
            <Button label={tr("Retour")} variant="secondary" onPress={back} />
          </View>
        ) : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }
  const trip = d.trip;

  function check(): string | null {
    for (let i = 0; i < pax.length; i++) {
      const p = pax[i];
      const who = pax.length > 1 ? ` (${tr("passager")} ${i + 1})` : "";
      if (p.fullName.trim().length < 3) return tr("Indiquez le nom complet, comme sur la pièce d'identité") + who;
      if (p.phone.replace(/\D/g, "").length < 8) return tr("Indiquez un numéro de téléphone valide") + who;
      if (p.idNumber.trim().length < 4) return tr("Indiquez le numéro de la pièce d'identité") + who;
      if (p.emergencyName.trim().length < 2) return tr("Indiquez le nom du contact d'urgence") + who;
      if (p.emergencyPhone.replace(/\D/g, "").length < 8) return tr("Indiquez le téléphone du contact d'urgence") + who;
    }
    return null;
  }

  async function pay() {
    if (!(await requireAccount("Connectez-vous pour réserver ce voyage.", `/voyage/${trip.id}`))) return;
    const bad = check();
    if (bad) { Alert.alert(tr("À compléter avant de payer"), bad); return; }
    if (busy || !cls) return;
    setBusy(true);
    try {
      const r = await api<{ orderId: string; free: boolean; redirectUrl?: string }>(`/api/v1/transport/trips/${trip.id}/order`, {
        method: "POST",
        body: {
          classId: cls.id, currency,
          passengers: pax.map((p) => ({ ...p, fullName: p.fullName.trim(), idNumber: p.idNumber.trim(), emergencyName: p.emergencyName.trim(), phone: withCountry(p.phone), emergencyPhone: withCountry(p.emergencyPhone) })),
        },
      });
      const go = (url?: string) => router.push({ pathname: "/paiement", params: { kind: "transport", orderId: r.orderId, tripId: trip.id, ...(url ? { url } : {}) } });
      if (r.redirectUrl) go(r.redirectUrl);
      else if (r.free) go();
      else {
        Alert.alert(tr("Paiement de test"), tr("Aucun argent réel n'est échangé. Simuler un paiement réussi ?"), [
          { text: tr("Échec"), style: "destructive", onPress: () => { api(`/api/v1/transport/orders/${r.orderId}/test-pay`, { method: "POST", body: { outcome: "failure" } }).catch(() => {}); } },
          { text: tr("Réussi"), onPress: async () => {
            try { await api(`/api/v1/transport/orders/${r.orderId}/test-pay`, { method: "POST", body: { outcome: "success" } }); go(); }
            catch (e) { Alert.alert(tr("Erreur"), e instanceof Error ? e.message : ""); }
          } },
        ]);
      }
    } catch (e) {
      Alert.alert(tr("Réservation impossible"), e instanceof Error ? e.message : tr("Erreur réseau"));
    } finally { setBusy(false); }
  }

  const money = currency === "USD" ? price(total) : fc(cdf(total, d.rate));
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour")}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <Text style={s.brand}>Aliko Event</Text>
        <Text style={s.stepN}>{tr("Étape 2 sur 3")}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 30, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={s.h1}>{pax.length > 1 ? tr("Informations des passagers") : tr("Informations passager")}</Text>
          <Text style={s.sub}>{tr("Veuillez renseigner les détails officiels pour le manifeste du voyage.")}</Text>
        </View>

        <View style={s.steps}>
          <View style={s.step}><Ionicons name="checkmark-circle-outline" size={16} color={C.muted} /><Text style={s.stepT}>1. {tr("Trajet")}</Text></View>
          <View style={[s.step, { backgroundColor: C.primary }]}><Text style={[s.stepT, { color: C.onPrimary, fontFamily: F.bold }]}>2. {tr("Passager")}</Text></View>
          <View style={s.step}><Text style={s.stepT}>3. {tr("Paiement")}</Text></View>
        </View>

        <View style={s.summary}>
          <View style={s.sumTop}>
            <Text style={s.vessel}>{trip.vessel}</Text>
            <Text style={s.sumPrice}>{price(cls.priceUsdCents)}</Text>
          </View>
          <View style={s.sumTop}>
            <Text style={s.route}>{trip.fromCity} → {trip.toCity}</Text>
            <Text style={s.clsT}>{cls.name}</Text>
          </View>
          <View style={s.sumFoot}>
            <View style={s.sumInfo}><Ionicons name="calendar-outline" size={16} color={C.muted} /><Text style={s.sumInfoT}>{dayLong(trip.departsAt)} · {hhmm(trip.departsAt)} · {duration(trip.departsAt, trip.arrivesAt)}</Text></View>
          </View>
        </View>

        {pax.map((p, i) => (
          <View key={i} style={s.block}>
            {pax.length > 1 && <Text style={s.blockT}>{tr("Passager")} {i + 1}</Text>}
            <Field label={tr("Nom complet (selon pièce d'identité)")} value={p.fullName} onChangeText={(v) => set(i, { fullName: v })} autoCapitalize="words" placeholder="Ex: Kabeya Mwamba" />
            <View style={{ gap: 6 }}>
              <Text style={s.fl}>{tr("Numéro de téléphone")}</Text>
              <View style={s.phoneRow}>
                <Text style={s.cc}>+243</Text>
                <TextInput value={p.phone} onChangeText={(v) => set(i, { phone: v })} keyboardType="phone-pad" placeholder="990000000" placeholderTextColor={C.muted} style={s.phoneIn} accessibilityLabel={tr("Numéro de téléphone")} />
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <Text style={s.fl}>{tr("Type de pièce d'identité")}</Text>
              <Pressable onPress={() => setShown((x) => ({ ...x, [i]: !x[i] }))} style={s.select} accessibilityRole="button">
                <Ionicons name="id-card-outline" size={20} color={C.muted} />
                <Text style={s.selectT}>{tr(ID_TYPES.find((x) => x.id === p.idType)?.fr ?? "")}</Text>
                <Ionicons name={shown[i] ? "chevron-up" : "chevron-down"} size={20} color={C.muted} />
              </Pressable>
              {shown[i] && (
                <View style={s.opts}>
                  {ID_TYPES.map((o) => (
                    <Pressable key={o.id} onPress={() => { set(i, { idType: o.id }); setShown((x) => ({ ...x, [i]: false })); }} style={s.opt} accessibilityRole="button">
                      <Text style={[s.optT, o.id === p.idType && { color: C.primary, fontFamily: F.bold }]}>{tr(o.fr)}</Text>
                      {o.id === p.idType && <Ionicons name="checkmark" size={18} color={C.primary} />}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
            <Field label={tr("Numéro de pièce")} value={p.idNumber} onChangeText={(v) => set(i, { idNumber: v })} autoCapitalize="characters" placeholder="Ex: 1048293847592" />
            <Field label={tr("Contact d'urgence : nom")} value={p.emergencyName} onChangeText={(v) => set(i, { emergencyName: v })} autoCapitalize="words" placeholder={tr("Nom d'un proche")} />
            <View style={{ gap: 6 }}>
              <Text style={s.fl}>{tr("Contact d'urgence : téléphone")}</Text>
              <View style={s.phoneRow}>
                <Text style={s.cc}>+243</Text>
                <TextInput value={p.emergencyPhone} onChangeText={(v) => set(i, { emergencyPhone: v })} keyboardType="phone-pad" placeholder="990000000" placeholderTextColor={C.muted} style={s.phoneIn} accessibilityLabel={tr("Contact d'urgence : téléphone")} />
              </View>
            </View>
          </View>
        ))}
        <Text style={s.legal}>{tr("Ces informations sont transmises à la compagnie et aux autorités de transport pour le manifeste, et ne servent à rien d'autre.")}</Text>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.totalL}>{tr("Total à payer")}{count > 1 ? ` (${count})` : ""}</Text>
          <Text style={s.totalV}>{money}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(["USD", "CDF"] as const).map((c) => (
              <Pressable key={c} onPress={() => setCurrency(c)} accessibilityRole="button" accessibilityState={{ selected: currency === c }} style={[s.cur, currency === c && { backgroundColor: C.primary, borderColor: C.primary }]}>
                <Text style={{ color: currency === c ? C.onPrimary : C.text, fontFamily: F.bold, fontSize: 12 }}>{c}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Button
          label={tr("Continuer vers le paiement")}
          icon={<Ionicons name="arrow-forward" size={20} color={C.onPrimary} />}
          onPress={pay}
          busy={busy}
          disabled={!trip.sellable || (d.payment === "none" && total > 0)}
          style={{ flex: 1.3 }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  top: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border },
  brand: { flex: 1, color: C.primary, fontFamily: H.extrabold, fontSize: 20 },
  stepN: { color: C.muted, fontFamily: F.medium, fontSize: 13 },
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 26, lineHeight: 33 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 22, marginTop: 4 },
  steps: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.card2, gap: 4 },
  step: { flex: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 4 },
  stepT: { color: C.muted, fontFamily: F.medium, fontSize: 13 },
  summary: { backgroundColor: C.card, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  sumTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  vessel: { color: C.primary, backgroundColor: C.card2, fontFamily: F.bold, fontSize: 15, paddingHorizontal: 12, paddingVertical: 5, borderRadius: R.pill, overflow: "hidden", flexShrink: 1 },
  sumPrice: { color: C.primary, fontFamily: H.extrabold, fontSize: 22 },
  route: { color: C.text, fontFamily: H.bold, fontSize: 18, flexShrink: 1 },
  clsT: { color: C.text, fontFamily: F.medium, fontSize: 15 },
  sumFoot: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10 },
  sumInfo: { flexDirection: "row", alignItems: "center", gap: 6 },
  sumInfoT: { color: C.muted, fontFamily: F.regular, fontSize: 13, flexShrink: 1 },
  block: { gap: 14, backgroundColor: C.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: C.border },
  blockT: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  fl: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  phoneRow: { flexDirection: "row", borderRadius: R.field, backgroundColor: C.field, overflow: "hidden", height: 50, alignItems: "center" },
  cc: { color: C.primary, fontFamily: F.semibold, fontSize: 16, paddingHorizontal: 14, lineHeight: 50, backgroundColor: C.card2 },
  phoneIn: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 16, paddingHorizontal: 14, height: 50 },
  select: { height: 50, borderRadius: R.field, backgroundColor: C.field, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  selectT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 16 },
  opts: { borderRadius: R.field, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, overflow: "hidden" },
  opt: { height: 46, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: C.border },
  optT: { color: C.text, fontFamily: F.regular, fontSize: 15 },
  legal: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 18 },
  bar: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: C.card, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  totalL: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  totalV: { color: C.primary, fontFamily: H.extrabold, fontSize: 24 },
  cur: { minWidth: 44, height: 28, borderRadius: 14, borderWidth: 1, borderColor: C.field, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
}));
