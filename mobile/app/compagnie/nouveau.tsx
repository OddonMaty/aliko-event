// Nouveau départ (compagnie) : trajet, horaires (heure de Lubumbashi), classes et prix. Brouillon ou mise en vente.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { CommissionCfg, commissionOf, MyCompany } from "../../lib/company";
import { PickRow } from "../../lib/editor/pickers";
import { fromIso, toIso } from "../../lib/editor/types";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Chip, Field } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { CITIES } from "../../lib/transport";

interface ClassRow { name: string; price: string; qty: string }

export default function NouveauDepart() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [companies, setCompanies] = useState<MyCompany[] | null>(null);
  const [cfg, setCfg] = useState<CommissionCfg | null>(null);
  const [companyId, setCompanyId] = useState("");
  const [mode, setMode] = useState<"boat" | "bus">("boat");
  const [vessel, setVessel] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromPlace, setFromPlace] = useState("");
  const [toPlace, setToPlace] = useState("");
  const [depDate, setDepDate] = useState("");
  const [depTime, setDepTime] = useState("");
  const [arrDate, setArrDate] = useState("");
  const [arrTime, setArrTime] = useState("");
  const [stops, setStops] = useState("0");
  const [notes, setNotes] = useState("");
  const [classes, setClasses] = useState<ClassRow[]>([{ name: "Standard", price: "", qty: "" }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ companies: MyCompany[]; commission: CommissionCfg | null }>("/api/v1/transport/company/trips").then((r) => {
      setCompanies(r.companies);
      setCfg(r.commission);
      if (r.companies[0]) { setCompanyId(r.companies[0].id); if (r.companies[0].mode !== "both") setMode(r.companies[0].mode); }
    }).catch(() => setCompanies([]));
  }, []);

  const company = companies?.find((c) => c.id === companyId);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/compagnie"));
  const setRow = (i: number, p: Partial<ClassRow>) => setClasses((a) => a.map((x, k) => (k === i ? { ...x, ...p } : x)));
  // Heure de Lubumbashi (UTC+2), quel que soit le fuseau du téléphone.
  const at = (d: string, h: string) => new Date(`${d}T${h}:00+02:00`);

  function check(): string {
    if (!companyId) return tr("Aucune compagnie rattachée à ce compte.", "No company linked to this account.");
    if (vessel.trim().length < 2) return tr(mode === "boat" ? "Indiquez le nom du bateau." : "Indiquez le nom ou l'immatriculation du bus.", mode === "boat" ? "Enter the boat name." : "Enter the bus name or plate.");
    if (!from || !to) return tr("Choisissez la ville de départ et celle d'arrivée.", "Choose the departure and arrival cities.");
    if (from === to) return tr("Le départ et l'arrivée doivent être différents.", "Departure and arrival must differ.");
    if (!depDate || !depTime) return tr("Indiquez la date et l'heure de départ.", "Enter the departure date and time.");
    if (!arrDate || !arrTime) return tr("Indiquez la date et l'heure d'arrivée prévues.", "Enter the expected arrival date and time.");
    if (at(depDate, depTime).getTime() < Date.now() + 3600_000) return tr("Le départ doit être dans plus d'une heure.", "Departure must be more than an hour from now.");
    if (at(arrDate, arrTime) <= at(depDate, depTime)) return tr("L'arrivée doit être après le départ.", "Arrival must be after departure.");
    for (const x of classes) {
      if (x.name.trim().length < 2) return tr("Chaque classe doit avoir un nom.", "Every class needs a name.");
      const p = Number(x.price.replace(",", "."));
      if (!Number.isFinite(p) || p < 0.5) return tr(`Prix invalide pour « ${x.name} » (minimum 0,50 $).`, `Invalid price for "${x.name}" (minimum $0.50).`);
      if (!Number.isInteger(Number(x.qty)) || Number(x.qty) < 1) return tr(`Nombre de places invalide pour « ${x.name} ».`, `Invalid number of seats for "${x.name}".`);
    }
    return "";
  }

  async function save(publish: boolean) {
    if (busy) return;
    const problem = check();
    if (problem) return Alert.alert(tr("À compléter", "To complete"), problem);
    setBusy(true);
    try {
      const r = await api<{ id: string }>("/api/v1/transport/company/trips", {
        method: "POST",
        body: {
          companyId, mode, vessel: vessel.trim(), fromCity: from, toCity: to, fromPlace: fromPlace.trim(), toPlace: toPlace.trim(),
          departsAt: at(depDate, depTime).toISOString(), arrivesAt: at(arrDate, arrTime).toISOString(),
          stops: Math.min(10, Math.max(0, Number(stops) || 0)), notes: notes.trim(), publish,
          classes: classes.map((x) => ({ name: x.name.trim(), priceUsdCents: Math.round(Number(x.price.replace(",", ".")) * 100), quantity: Number(x.qty) })),
        },
      });
      router.replace(`/compagnie/${r.id}`);
    } catch (e) {
      Alert.alert(tr("Enregistrement impossible", "Could not save"), e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(false); }
  }

  const today = fromIso(toIso(new Date()));
  const fmt = (c: number) => `${(c / 100).toFixed(2).replace(".", ",")} $`;
  // Ce que la compagnie reçoit par billet, d'après la commission réglée par Aliko Event.
  const net = (x: ClassRow) => {
    const p = Math.round(Number(x.price.replace(",", ".")) * 100);
    if (!cfg || !Number.isFinite(p) || p < 50) return "";
    const c = commissionOf(p, cfg);
    return tr(`Commission d'Aliko Event : ${fmt(c)} par billet. Vous recevez ${fmt(p - c)}.`, `Aliko Event commission: ${fmt(c)} per ticket. You receive ${fmt(p - c)}.`);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Nouveau départ", "New trip")}</Text>
          <Text style={s.hSub}>{tr("Heures de Lubumbashi (UTC+2)", "Lubumbashi time (UTC+2)")}</Text>
        </View>
      </View>
      {!companies ? <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} /> : companies.length === 0 ? (
        <View style={{ padding: 24, gap: 12 }}><Text style={s.err}>{tr("Aucune compagnie rattachée à ce compte.", "No company linked to this account.")}</Text><Button label={tr("Retour", "Back")} onPress={back} /></View>
      ) : (
        <>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 32 }}>
            {companies.length > 1 && (
              <View style={{ gap: 8 }}>
                <Text style={s.label}>{tr("Compagnie", "Company")}</Text>
                <View style={s.chips}>{companies.map((c) => <Chip key={c.id} label={c.name} selected={companyId === c.id} onPress={() => { setCompanyId(c.id); if (c.mode !== "both") setMode(c.mode); }} />)}</View>
              </View>
            )}
            {company?.mode === "both" && (
              <View style={{ gap: 8 }}>
                <Text style={s.label}>{tr("Type de transport", "Transport type")}</Text>
                <View style={s.chips}>
                  <Chip label={tr("Bateau (lac)", "Boat (lake)")} selected={mode === "boat"} onPress={() => setMode("boat")} />
                  <Chip label={tr("Bus (route)", "Bus (road)")} selected={mode === "bus"} onPress={() => setMode("bus")} />
                </View>
              </View>
            )}
            <Field label={mode === "boat" ? tr("Nom du bateau", "Boat name") : tr("Nom ou plaque du bus", "Bus name or plate")} value={vessel} onChangeText={setVessel} maxLength={60} />

            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Ville de départ", "Departure city")}</Text>
              <View style={s.chips}>{CITIES.map((c) => <Chip key={c} label={c} selected={from === c} onPress={() => setFrom(c)} />)}</View>
              <Field label={tr("Lieu d'embarquement (facultatif)", "Boarding place (optional)")} value={fromPlace} onChangeText={setFromPlace} maxLength={80} placeholder={mode === "boat" ? tr("Port de …", "Port of …") : tr("Gare routière de …", "Bus station of …")} />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Ville d'arrivée", "Arrival city")}</Text>
              <View style={s.chips}>{CITIES.map((c) => <Chip key={c} label={c} selected={to === c} onPress={() => setTo(c)} />)}</View>
              <Field label={tr("Lieu d'arrivée (facultatif)", "Arrival place (optional)")} value={toPlace} onChangeText={setToPlace} maxLength={80} />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Départ", "Departure")}</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <PickRow label={tr("Date", "Date")} value={depDate} placeholder={tr("Choisir", "Choose")} mode="date" icon="calendar-outline" min={today} onChange={(v) => { setDepDate(v); if (!arrDate) setArrDate(v); }} />
                <PickRow label={tr("Heure", "Time")} value={depTime} placeholder="06:00" mode="time" icon="time-outline" onChange={setDepTime} />
              </View>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Arrivée prévue", "Expected arrival")}</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <PickRow label={tr("Date", "Date")} value={arrDate} placeholder={tr("Choisir", "Choose")} mode="date" icon="calendar-outline" min={today} onChange={setArrDate} />
                <PickRow label={tr("Heure", "Time")} value={arrTime} placeholder="18:00" mode="time" icon="time-outline" onChange={setArrTime} />
              </View>
            </View>
            <Field label={tr("Escales (0 = direct)", "Stops (0 = direct)")} value={stops} onChangeText={(v) => setStops(v.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" />
            <Field label={tr("Note pour les voyageurs (facultatif)", "Note for travellers (optional)")} value={notes} onChangeText={setNotes} maxLength={300} multiline />

            <View style={{ gap: 10 }}>
              <Text style={s.h}>{tr("Classes et prix", "Classes and prices")}</Text>
              {classes.map((x, i) => (
                <View key={i} style={s.card}>
                  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                    <View style={{ flex: 1 }}><Field label={tr("Nom de la classe", "Class name")} value={x.name} onChangeText={(v) => setRow(i, { name: v })} maxLength={40} placeholder="VIP, Standard…" /></View>
                    <Pressable onPress={() => setClasses((a) => a.filter((_, k) => k !== i))} disabled={classes.length === 1} style={[s.del, classes.length === 1 && { opacity: 0.35 }]} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr("Supprimer cette classe", "Remove this class")}>
                      <Ionicons name="trash-outline" size={20} color={C.bad} />
                    </Pressable>
                  </View>
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ flex: 1 }}><Field label={tr("Prix ($)", "Price ($)")} value={x.price} onChangeText={(v) => setRow(i, { price: v })} keyboardType="decimal-pad" /></View>
                    <View style={{ flex: 1 }}><Field label={tr("Places", "Seats")} value={x.qty} onChangeText={(v) => setRow(i, { qty: v.replace(/\D/g, "") })} keyboardType="number-pad" /></View>
                  </View>
                  {!!net(x) && <Text style={s.hint}>{net(x)}</Text>}
                </View>
              ))}
              {classes.length < 6 && <Button variant="secondary" label={tr("Ajouter une classe", "Add a class")} icon={<Ionicons name="add" size={20} color={C.primary} />} onPress={() => setClasses((a) => [...a, { name: "", price: "", qty: "" }])} />}
              <Text style={s.hint}>{tr("Le prix est en dollars. Aliko Event retient sa commission sur chaque billet vendu. Prix et horaires ne changent plus dès qu'un billet est vendu.", "Prices are in US dollars. Aliko Event deducts its commission on each ticket sold. Prices and times cannot change once a ticket is sold.")}</Text>
            </View>
          </ScrollView>
          <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
            <Button variant="secondary" label={tr("Brouillon", "Draft")} onPress={() => save(false)} disabled={busy} style={{ flex: 1 }} />
            <Button label={tr("Mettre en vente", "Put on sale")} onPress={() => save(true)} busy={busy} style={{ flex: 1.4 }} />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  label: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  h: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 12, borderWidth: 1, borderColor: C.border },
  del: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: R.field, backgroundColor: C.card2 },
  bar: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
}));
