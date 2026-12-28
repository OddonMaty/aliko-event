// Versements de l'organisateur : soldes, coordonnées où recevoir l'argent, historique.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, usd } from "../../lib/api";
import { useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Chip, Field } from "../../lib/kit";
import { OPERATORS, Payouts } from "../../lib/organizer";
import { C, R, themed, useTheme } from "../../lib/theme";
import { dateLocale } from "../../lib/locale";

const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lubumbashi" });

export default function Versements() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { me } = useMe();
  const [d, setD] = useState<Payouts | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [operator, setOperator] = useState("airtel");
  const [phone, setPhone] = useState("");
  const [holder, setHolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<Payouts>("/api/v1/organizer/payouts");
      setD(r); setError("");
      if (r.info) { setOperator(r.info.operator); setPhone(r.info.phone); setHolder(r.info.holderName); }
    } catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));

  async function save() {
    if (busy) return;
    if (phone.trim().length < 6) return Alert.alert(tr("À compléter", "To complete"), operator === "banque" ? tr("Indiquez le numéro de compte.", "Enter the account number.") : tr("Indiquez le numéro de téléphone.", "Enter the phone number."));
    if (holder.trim().length < 2) return Alert.alert(tr("À compléter", "To complete"), tr("Indiquez le nom du titulaire.", "Enter the account holder's name."));
    setBusy(true); setSaved(false);
    try {
      await api("/api/organizer/payout-info", { method: "PUT", body: { operator, phone: phone.trim(), holderName: holder.trim() } });
      setSaved(true);
      await load();
    } catch (e) { Alert.alert(tr("Enregistrement impossible", "Could not save"), e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  }

  const missingInfo = !!d && d.balance.due > 0 && !d.info;
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Mes versements", "My payouts")}</Text>
          <Text style={s.hSub}>{tr("Votre argent, commission déduite", "Your money, commission deducted")}</Text>
        </View>
      </View>

      {!d && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} />}
      {!d && !!error && <View style={{ padding: 24, gap: 12 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>}

      {d && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
          <Text style={s.sub}>
            {d.delayDays === 0
              ? tr("Votre argent vous est reversé dès la fin de chaque événement, commission d'Aliko Event déduite.", "Your money is paid out as soon as each event ends, Aliko Event commission deducted.")
              : tr(`Votre argent vous est reversé ${d.delayDays} jour(s) après la date de chaque événement, commission d'Aliko Event déduite.`, `Your money is paid out ${d.delayDays} day(s) after each event's date, Aliko Event commission deducted.`)}
          </Text>

          <View style={s.tiles}>
            {([
              [tr("À recevoir maintenant", "Due now"), d.balance.due, true],
              [tr("Après l'événement", "After the event"), d.balance.pending, false],
              [tr("Déjà versé", "Already paid"), d.balance.paid, false],
              [tr("Total de vos ventes (net)", "Total sales (net)"), d.balance.net, false],
            ] as const).map(([l, v, hi]) => (
              <View key={l} style={[s.tile, hi && { borderWidth: 1, borderColor: C.primary }]}>
                <Text style={s.tileV} numberOfLines={1} adjustsFontSizeToFit>{usd(v)}</Text>
                <Text style={s.tileL} numberOfLines={2}>{l}</Text>
              </View>
            ))}
          </View>

          {missingInfo && (
            <View style={s.alert}><Text style={s.alertT}>{tr("Vous avez de l'argent à recevoir : renseignez ci-dessous où vous le verser.", "You have money to receive: enter below where to send it.")}</Text></View>
          )}

          <Text style={s.h}>{tr("Où recevoir mes versements", "Where to receive my payouts")}</Text>
          <View style={s.chips}>{OPERATORS.map((o) => <Chip key={o.id} label={o.label} selected={operator === o.id} onPress={() => { setOperator(o.id); setSaved(false); }} />)}</View>
          <Field label={operator === "banque" ? tr("Numéro de compte", "Account number") : tr("Numéro de téléphone", "Phone number")} value={phone} onChangeText={(v) => { setPhone(v); setSaved(false); }} maxLength={40} keyboardType={operator === "banque" ? "default" : "phone-pad"} />
          <Field label={tr("Nom du titulaire", "Account holder name")} value={holder || me?.name || ""} onChangeText={(v) => { setHolder(v); setSaved(false); }} maxLength={80} />
          <Button label={saved ? tr("Enregistré", "Saved") : tr("Enregistrer", "Save")} onPress={save} busy={busy} icon={saved ? <Ionicons name="checkmark" size={20} color={C.onPrimary} /> : undefined} />

          <Text style={s.h}>{tr("Historique", "History")}</Text>
          {d.history.length === 0 ? <Text style={s.sub}>{tr("Aucun versement pour le moment.", "No payout yet.")}</Text> : (
            <View style={s.list}>
              {d.history.map((p, i) => (
                <View key={p.id} style={[s.hRow, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.hRowT}>{day(p.createdAt)}</Text>
                    <Text style={s.sub} numberOfLines={2}>{OPERATORS.find((o) => o.id === p.operator)?.label ?? tr("Versement", "Payout")}{p.destination ? ` ${p.destination}` : ""}{p.reference ? ` · ${tr("réf.", "ref.")} ${p.reference}` : ""}</Text>
                  </View>
                  <Text style={s.amount}>{usd(p.amount)}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", flexGrow: 1, backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 2 },
  tileV: { color: C.text, fontFamily: H.extrabold, fontSize: 22 },
  tileL: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  alert: { backgroundColor: C.card2, borderRadius: R.card, padding: 14, borderWidth: 1, borderColor: C.primary },
  alertT: { color: C.text, fontFamily: F.medium, fontSize: 14, lineHeight: 20 },
  h: { color: C.text, fontFamily: H.bold, fontSize: 17, marginTop: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  list: { backgroundColor: C.card, borderRadius: R.card, paddingHorizontal: 14 },
  hRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  hRowT: { color: C.text, fontFamily: F.semibold, fontSize: 14 },
  amount: { color: C.text, fontFamily: F.bold, fontSize: 15 },
}));
