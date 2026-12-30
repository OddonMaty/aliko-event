// Voyages (maquette « transport_aliko_event ») : bateau (lac) ou bus (route), départ, arrivée, date, passagers, puis trajets disponibles.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "../api";
import { PickRow } from "../editor/pickers";
import { fromIso, toIso } from "../editor/types";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { Button } from "../kit";
import { C, R, themed, useTheme } from "../theme";
import { CITIES, delayLabel, duration, hhmm, hhmmPlus, MAX_PASSENGERS, price, type Trip } from "../transport";

const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return toIso(d); };

function CityField({ label, value, onPick, icon }: { label: string; value: string; onPick: (c: string) => void; icon: "radio-button-off" | "location-outline" }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <View style={s.lblRow}><Ionicons name={icon} size={16} color={C.muted} /><Text style={s.lbl}>{label}</Text></View>
      <Pressable onPress={() => setOpen(true)} style={s.field} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={s.fieldT}>{value}</Text>
        <Ionicons name="business-outline" size={22} color={C.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
          <View style={s.sheet}>
            <Text style={s.sheetT}>{label}</Text>
            {CITIES.map((c) => (
              <Pressable key={c} onPress={() => { onPick(c); setOpen(false); }} style={s.cityRow} accessibilityRole="button">
                <Text style={[s.cityT, c === value && { color: C.primary, fontFamily: F.bold }]}>{c}</Text>
                {c === value && <Ionicons name="checkmark" size={20} color={C.primary} />}
              </Pressable>
            ))}
            <Button label={t("Fermer")} variant="ghost" onPress={() => setOpen(false)} />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function TravelPanel({ to: toParam, from: fromParam, mode: modeParam, date: dateParam }: { to?: string; from?: string; mode?: string; date?: string } = {}) {
  useTheme();
  const { t } = useI18n();
  const [mode, setMode] = useState<"boat" | "bus">(modeParam === "bus" ? "bus" : "boat");
  const target = CITIES.find((c) => c.toLowerCase() === (toParam ?? "").trim().toLowerCase());
  const fromTarget = CITIES.find((c) => c.toLowerCase() === (fromParam ?? "").trim().toLowerCase());
  const [from, setFrom] = useState(fromTarget && fromTarget !== target ? fromTarget : target === "Kalemie" ? "Uvira" : "Kalemie");
  const [to, setTo] = useState(target ?? "Uvira");
  const [date, setDate] = useState(dateParam && dateParam >= tomorrow() ? dateParam : tomorrow());
  const [n, setN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [searched, setSearched] = useState({ n: 1 });

  function swap() { setFrom(to); setTo(from); }
  function pickFrom(c: string) { setFrom(c); if (c === to) setTo(from); }
  function pickTo(c: string) { setTo(c); if (c === from) setFrom(to); }

  async function search() {
    setBusy(true);
    setError("");
    try {
      const qs = new URLSearchParams({ mode, from, to, date, passengers: String(n) });
      const r = await api<{ trips: Trip[] }>(`/api/v1/transport/search?${qs}`);
      setTrips(r.trips);
      setSearched({ n });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Erreur réseau"));
    } finally { setBusy(false); }
  }

  const rows = (trips ?? []).flatMap((tr) => tr.classes.map((c) => ({ tr, c })));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View style={s.seg}>
        {([["boat", "boat-outline", t("Bateau (Lac)")], ["bus", "bus-outline", t("Bus (Route)")]] as const).map(([id, icon, label]) => (
          <Pressable key={id} onPress={() => { setMode(id); setTrips(null); }} style={[s.segItem, mode === id && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: mode === id }}>
            <Ionicons name={icon} size={20} color={mode === id ? C.onPrimary : C.muted} />
            <Text style={[s.segT, mode === id && { color: C.onPrimary, fontFamily: F.bold }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.form}>
        <CityField label={t("Départ")} value={from} onPick={pickFrom} icon="radio-button-off" />
        <Pressable onPress={swap} style={s.swap} accessibilityRole="button" accessibilityLabel={t("Inverser départ et arrivée")}><Ionicons name="swap-vertical" size={22} color={C.onPrimary} /></Pressable>
        <CityField label={t("Arrivée")} value={to} onPick={pickTo} icon="location-outline" />
        <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}><PickRow label={t("Date")} value={date} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(toIso(new Date()))} onChange={setDate} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={s.lblRow}><Ionicons name="people-outline" size={16} color={C.muted} /><Text style={s.lbl}>{t("Passagers")}</Text></View>
            <View style={s.stepper}>
              <Pressable onPress={() => setN((v) => Math.max(1, v - 1))} disabled={n <= 1} hitSlop={6} style={[s.stepBtn, n <= 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Retirer un passager")}><Ionicons name="remove" size={20} color={C.primary} /></Pressable>
              <Text style={s.stepT}>{n}</Text>
              <Pressable onPress={() => setN((v) => Math.min(MAX_PASSENGERS, v + 1))} disabled={n >= MAX_PASSENGERS} hitSlop={6} style={[s.stepBtn, n >= MAX_PASSENGERS && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Ajouter un passager")}><Ionicons name="add" size={20} color={C.primary} /></Pressable>
            </View>
          </View>
        </View>
        <Button label={t("Rechercher")} icon={<Ionicons name="search" size={20} color={C.onPrimary} />} onPress={search} busy={busy} />
      </View>

      <View style={s.info}>
        <Ionicons name="information-circle-outline" size={22} color={C.primary} />
        <Text style={s.infoT}>{t("Pièce d'identité requise pour le manifeste passagers")}</Text>
      </View>

      {!!error && <Text style={{ color: C.bad, fontFamily: F.medium, fontSize: 14 }}>{error}</Text>}
      {busy && <ActivityIndicator color={C.primary} />}

      {trips && !busy && (
        <>
          <View style={s.resHead}>
            <Text style={s.resT}>{t("Trajets disponibles")}</Text>
            <Text style={s.resN}>{rows.length} {rows.length > 1 ? t("résultats") : t("résultat")}</Text>
          </View>
          {rows.length === 0 && (
            <View style={s.empty}>
              <Ionicons name={mode === "boat" ? "boat-outline" : "bus-outline"} size={34} color={C.muted} />
              <Text style={s.emptyT}>{t("Aucun départ ce jour-là")}</Text>
              <Text style={s.emptyS}>{t("Essayez une autre date ou l'autre mode de transport.")}</Text>
            </View>
          )}
          {rows.map(({ tr, c }) => {
            const ok = c.available !== false && tr.sellable;
            const low = c.left > 0 && c.left <= 5;
            return (
              <Pressable
                key={tr.id + c.id}
                disabled={!ok}
                onPress={() => router.push({ pathname: "/voyage/[id]", params: { id: tr.id, classId: c.id, n: String(searched.n) } })}
                style={[s.card, !ok && { opacity: 0.55 }]}
                accessibilityRole="button"
                accessibilityLabel={`${tr.vessel} ${tr.fromCity} ${tr.toCity} ${hhmm(tr.departsAt)}`}
              >
                <View style={s.cardTop}>
                  <View style={s.cardIcon}><Ionicons name={tr.mode === "boat" ? "boat-outline" : "bus-outline"} size={24} color={C.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.vessel} numberOfLines={1}>{tr.vessel}</Text>
                    <Text style={s.line} numberOfLines={1}>{tr.company} · {tr.fromCity} - {tr.toCity}</Text>
                  </View>
                  <Text style={s.cls}>{c.name}</Text>
                </View>
                <View style={s.times}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.hour}>{hhmm(tr.departsAt)}</Text>
                    <Text style={s.place} numberOfLines={1}>{tr.fromPlace || tr.fromCity}</Text>
                  </View>
                  <View style={s.mid}>
                    <Text style={s.dur}>{duration(tr.departsAt, tr.arrivesAt)}</Text>
                    <View style={s.track}><View style={s.dot} /></View>
                    <Text style={[s.stops, tr.stops === 0 && { color: C.primary }]}>{tr.stops === 0 ? t("Direct") : `${tr.stops} ${tr.stops > 1 ? t("escales") : t("escale")}`}</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={s.hour}>{hhmm(tr.arrivesAt)}</Text>
                    <Text style={s.place} numberOfLines={1}>{tr.toPlace || tr.toCity}</Text>
                  </View>
                </View>
                {tr.delayMinutes > 0 && (
                  <Text style={s.delay}>{t("Retard d'environ")} {delayLabel(tr.delayMinutes)} · {t("départ vers")} {hhmmPlus(tr.departsAt, tr.delayMinutes)}</Text>
                )}
                <View style={s.bottom}>
                  <Text style={[s.seats, low && { color: C.bad, backgroundColor: "#FDECEA" }]}>
                    {c.left === 0 ? t("Complet") : c.available === false ? `${c.left} ${c.left > 1 ? t("places seulement") : t("place seulement")}` : `${c.left} ${c.left > 1 ? t("places restantes") : t("place restante")}`}
                  </Text>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={s.priceL}>{t("Prix")}</Text>
                    <Text style={s.price}>{price(c.priceUsdCents)}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  seg: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.card2, gap: 4 },
  segItem: { flex: 1, height: 50, borderRadius: 12, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 15 },
  form: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 14, borderWidth: 1, borderColor: C.border },
  lblRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  lbl: { color: C.muted, fontFamily: F.medium, fontSize: 13 },
  field: { height: 54, borderRadius: R.field, backgroundColor: C.field, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  fieldT: { color: C.text, fontFamily: F.semibold, fontSize: 17 },
  swap: { alignSelf: "flex-end", width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginVertical: -6 },
  stepper: { height: 54, borderRadius: R.field, backgroundColor: C.field, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.primary, alignItems: "center", justifyContent: "center" },
  stepT: { color: C.text, fontFamily: F.bold, fontSize: 17 },
  info: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border },
  infoT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 13 },
  resHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 6 },
  resT: { color: C.text, fontFamily: H.bold, fontSize: 22 },
  resN: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  empty: { alignItems: "center", gap: 6, paddingVertical: 28 },
  emptyT: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  emptyS: { color: C.muted, fontFamily: F.regular, fontSize: 13, textAlign: "center" },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 14, shadowColor: "#111827", shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  cardIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  vessel: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  line: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  cls: { color: C.primary, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 12, paddingHorizontal: 12, paddingVertical: 5, borderRadius: R.pill, overflow: "hidden" },
  times: { flexDirection: "row", alignItems: "center", gap: 8 },
  hour: { color: C.text, fontFamily: H.extrabold, fontSize: 24 },
  place: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  mid: { flex: 1.2, alignItems: "center", gap: 4 },
  dur: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  track: { height: 2, alignSelf: "stretch", backgroundColor: C.border, justifyContent: "center", alignItems: "flex-end" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.muted },
  stops: { color: C.muted, fontFamily: F.medium, fontSize: 12 },
  bottom: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  delay: { color: C.bad, backgroundColor: "#FDECEA", fontFamily: F.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, overflow: "hidden", alignSelf: "flex-start", marginTop: 10 },
  seats: { color: C.muted, backgroundColor: C.card2, fontFamily: F.medium, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  priceL: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  price: { color: C.primary, fontFamily: H.extrabold, fontSize: 28 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 4 },
  sheetT: { color: C.text, fontFamily: H.bold, fontSize: 18, marginBottom: 8 },
  cityRow: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: C.border },
  cityT: { color: C.text, fontFamily: F.medium, fontSize: 17 },
}));
