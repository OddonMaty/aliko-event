// Espace d'un hôtel : demandes à confirmer, chambres et tarifs, vérification du bon à l'arrivée.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { F, H } from "../../lib/fonts";
import { dayMonth } from "../../lib/hotels";
import type { ManageBooking, ManageData, ManageRoom, Voucher } from "../../lib/hotelier";
import { useI18n } from "../../lib/i18n";
import { Button, Field } from "../../lib/kit";
import { C, themed, useTheme } from "../../lib/theme";
import { price } from "../../lib/transport";

type Tab = "requests" | "rooms" | "arrival";

export default function HotelierHotel() {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<ManageData | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("requests");
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try { setError(""); setD(await api<ManageData>(`/api/v1/hotels/manage/${id}`)); }
    catch (e) { setError(e instanceof Error ? e.message : t("Erreur réseau")); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/hotelier"));
  const pending = d?.bookings.filter((b) => b.status === "pending").length ?? 0;

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Retour")}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <Text style={s.title} numberOfLines={1}>{d?.hotel.name ?? t("Mon hôtel", "My hotel")}</Text>
        <View style={{ width: 24 }} />
      </View>
      <View style={s.seg}>
        {([["requests", `${t("Demandes")}${pending ? ` (${pending})` : ""}`], ["rooms", t("Chambres")], ["arrival", t("Arrivée")]] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.segItem, tab === k && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[s.segT, tab === k && { color: C.onPrimary, fontFamily: F.bold }]} numberOfLines={1}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!!error && <Text style={s.err}>{error}</Text>}
        {!d && !error && <ActivityIndicator color={C.primary} />}
        {d && tab === "requests" && <Requests hotelId={d.hotel.id} bookings={d.bookings} reload={load} />}
        {d && tab === "rooms" && <Rooms hotelId={d.hotel.id} rooms={d.rooms} reload={load} />}
        {d && tab === "arrival" && <Arrival hotelId={d.hotel.id} reload={load} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Requests({ bookings, reload }: { hotelId: string; bookings: ManageBooking[]; reload: () => void }) {
  const { t } = useI18n();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const label: Record<string, string> = { pending: t("À traiter"), confirmed: t("Confirmée"), declined: t("Refusée"), cancelled: t("Annulée par le client") };

  function decide(b: ManageBooking, decision: "confirmed" | "declined") {
    const go = async () => {
      setBusy(b.id);
      try { await api(`/api/v1/hotels/manage/bookings/${b.id}/decide`, { method: "POST", body: { decision, note: (notes[b.id] ?? "").trim() } }); reload(); }
      catch (e) { Alert.alert(t("Action impossible"), e instanceof Error ? e.message : t("Erreur réseau")); }
      finally { setBusy(""); }
    };
    Alert.alert(
      decision === "confirmed" ? t("Confirmer cette demande ?", "Confirm this request?") : t("Refuser cette demande ?", "Decline this request?"),
      t("Le client sera prévenu par e-mail et dans l'app.", "The guest will be told by email and in the app."),
      [{ text: t("Retour"), style: "cancel" }, { text: decision === "confirmed" ? t("Confirmer") : t("Refuser"), style: decision === "confirmed" ? "default" : "destructive", onPress: go }],
    );
  }

  if (bookings.length === 0) return <Text style={s.empty}>{t("Aucune demande pour le moment.")}</Text>;
  return (
    <>
      {bookings.map((b) => (
        <View key={b.id} style={s.card}>
          <View style={s.rowBetween}>
            <Text style={s.name} numberOfLines={1}>{b.guestName}</Text>
            <View style={[s.pill, b.status !== "pending" && { backgroundColor: C.card2 }]}><Text style={[s.pillT, (b.status === "declined" || b.status === "cancelled") && { color: C.bad }]}>{label[b.status]}</Text></View>
          </View>
          <Text style={s.sub}>{dayMonth(b.checkIn)} → {dayMonth(b.checkOut)} · {b.nights} {t("nuit(s)")} · {b.guests} {t("pers.")}</Text>
          {(b.room || b.estimatedUsdCents > 0) && <Text style={s.sub}>{[b.room, b.estimatedUsdCents > 0 ? `${t("estimation")} ${price(b.estimatedUsdCents)}` : ""].filter(Boolean).join(" · ")}</Text>}
          <Pressable onPress={() => Linking.openURL(`tel:${b.phone.replace(/[^\d+]/g, "")}`)} style={s.call} accessibilityRole="button" accessibilityLabel={`${t("Appeler")} ${b.phone}`}>
            <Ionicons name="call-outline" size={18} color={C.primary} /><Text style={s.callT}>{b.phone}</Text>
          </Pressable>
          {!!b.note && <View style={s.msg}><Ionicons name="chatbubble-ellipses-outline" size={18} color={C.primary} /><Text style={s.msgT}>{b.note}</Text></View>}
          <Text style={s.ref}>REF : {b.reference}{b.checkedInAt ? ` · ${t("arrivé")}` : ""}</Text>
          {b.status === "pending" ? (
            <View style={{ gap: 10 }}>
              <Field label={t("Message pour le client (facultatif)")} value={notes[b.id] ?? ""} onChangeText={(v) => setNotes((n) => ({ ...n, [b.id]: v }))} maxLength={500} placeholder={t("Heure d'arrivée, étage, instructions…")} />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button label={t("Refuser")} variant="secondary" onPress={() => decide(b, "declined")} disabled={busy === b.id} style={{ flex: 1 }} />
                <Button label={t("Confirmer")} onPress={() => decide(b, "confirmed")} busy={busy === b.id} style={{ flex: 1 }} />
              </View>
            </View>
          ) : !!b.hotelNote && <Text style={s.sub}>{t("Message envoyé :")} {b.hotelNote}</Text>}
        </View>
      ))}
    </>
  );
}

function Rooms({ hotelId, rooms, reload }: { hotelId: string; rooms: ManageRoom[]; reload: () => void }) {
  const { t } = useI18n();
  const [edit, setEdit] = useState<ManageRoom | "new" | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [priceUsd, setPriceUsd] = useState("");
  const [cap, setCap] = useState("2");
  const [busy, setBusy] = useState(false);

  function open(r: ManageRoom | "new") {
    setEdit(r);
    setName(r === "new" ? "" : r.name); setDesc(r === "new" ? "" : r.description);
    setPriceUsd(r === "new" ? "" : (r.priceUsdCents / 100).toFixed(2)); setCap(r === "new" ? "2" : String(r.capacity));
  }
  async function save() {
    const p = Number(priceUsd.replace(",", "."));
    const c = Math.round(Number(cap));
    if (name.trim().length < 2) { Alert.alert(t("À compléter"), t("Indiquez le nom de la chambre")); return; }
    if (!Number.isFinite(p) || p < 0) { Alert.alert(t("À compléter"), t("Indiquez le prix par nuit en dollars")); return; }
    if (!Number.isFinite(c) || c < 1 || c > 20) { Alert.alert(t("À compléter"), t("Capacité : de 1 à 20 personnes")); return; }
    setBusy(true);
    try {
      await api(`/api/v1/hotels/manage/${hotelId}/rooms`, { method: "POST", body: { roomId: edit && edit !== "new" ? edit.id : null, name: name.trim(), description: desc.trim(), priceUsd: p, capacity: c } });
      setEdit(null); reload();
    } catch (e) { Alert.alert(t("Enregistrement impossible"), e instanceof Error ? e.message : t("Erreur réseau")); }
    finally { setBusy(false); }
  }
  function remove(r: ManageRoom) {
    Alert.alert(t("Supprimer cette chambre ?", "Delete this room?"), t("Les demandes déjà reçues sont conservées.", "Requests already received are kept."), [
      { text: t("Garder"), style: "cancel" },
      { text: t("Supprimer"), style: "destructive", onPress: async () => {
        try { await api(`/api/v1/hotels/manage/${hotelId}/rooms`, { method: "DELETE", body: { roomId: r.id } }); setEdit(null); reload(); }
        catch (e) { Alert.alert(t("Suppression impossible"), e instanceof Error ? e.message : t("Erreur réseau")); }
      } },
    ]);
  }

  return (
    <>
      {rooms.map((r) => (
        <Pressable key={r.id} onPress={() => open(r)} style={s.card} accessibilityRole="button" accessibilityLabel={r.name}>
          <View style={s.rowBetween}>
            <Text style={s.name} numberOfLines={1}>{r.name}</Text>
            <Text style={s.roomP}>{price(r.priceUsdCents)} <Text style={s.sub}>/ {t("nuit")}</Text></Text>
          </View>
          <Text style={s.sub}>{t(`${r.capacity} pers. max`, `Up to ${r.capacity} guests`)}{r.description ? ` · ${r.description}` : ""}</Text>
          <Text style={s.edit}>{t("Modifier")}</Text>
        </Pressable>
      ))}
      {rooms.length === 0 && edit === null && <Text style={s.empty}>{t("Aucune chambre. Ajoutez-en une pour qu'elle apparaisse avec son prix.")}</Text>}
      {edit !== null && (
        <View style={s.card}>
          <Text style={s.name}>{edit === "new" ? t("Nouvelle chambre") : t("Modifier la chambre")}</Text>
          <Field label={t("Nom")} value={name} onChangeText={setName} maxLength={80} placeholder={t("Chambre standard")} />
          <Field label={t("Prix par nuit ($)")} value={priceUsd} onChangeText={setPriceUsd} keyboardType="decimal-pad" placeholder="45" />
          <Field label={t("Personnes (maximum)")} value={cap} onChangeText={setCap} keyboardType="number-pad" maxLength={2} />
          <Field label={t("Description (facultatif)")} value={desc} onChangeText={setDesc} maxLength={500} multiline placeholder={t("Lit, vue, équipements…")} />
          <Button label={t("Enregistrer")} onPress={save} busy={busy} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button label={t("Annuler")} variant="secondary" onPress={() => setEdit(null)} style={{ flex: 1 }} />
            {edit !== "new" && <Button label={t("Supprimer")} variant="ghost" onPress={() => remove(edit)} style={{ flex: 1 }} />}
          </View>
        </View>
      )}
      {edit === null && <Button label={t("Ajouter une chambre")} icon={<Ionicons name="add" size={20} color={C.onPrimary} />} onPress={() => open("new")} />}
    </>
  );
}

function Arrival({ hotelId, reload }: { hotelId: string; reload: () => void }) {
  const { t } = useI18n();
  const [ref, setRef] = useState("");
  const [v, setV] = useState<Voucher | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function check(confirm: boolean) {
    setBusy(true); setError("");
    try {
      const r = await api<{ voucher: Voucher }>(`/api/v1/hotels/manage/${hotelId}/voucher`, { method: "POST", body: { reference: v?.reference ?? ref, confirm } });
      setV(r.voucher);
      if (confirm) reload();
    } catch (e) { setV(null); setError(e instanceof Error ? e.message : t("Erreur réseau")); }
    finally { setBusy(false); }
  }
  const verdictT = (x: Voucher) => x.verdict === "ok" && x.checkedInAt ? t("Arrivée enregistrée") : x.verdict === "ok" ? t("Bon valable") : x.verdict === "already" ? t("Arrivée déjà enregistrée") : x.verdict === "ended" ? t("Séjour terminé") : t("Réservation non confirmée");

  return (
    <>
      <View style={s.policy}>
        <Ionicons name="information-circle-outline" size={20} color={C.primary} />
        <Text style={s.policyT}>{t("Saisissez la référence affichée sous le QR du client (commence par AH-) pour vérifier son bon et enregistrer son arrivée.")}</Text>
      </View>
      <Field label={t("Référence du bon")} value={ref} onChangeText={(x) => { setRef(x); setV(null); }} autoCapitalize="characters" autoCorrect={false} placeholder="AH-XXXXXXXX-XXXXXX" />
      <Button label={t("Vérifier le bon")} icon={<Ionicons name="shield-checkmark-outline" size={20} color={C.onPrimary} />} onPress={() => check(false)} busy={busy} disabled={ref.trim().length < 6} />
      {!!error && <Text style={s.err}>{error}</Text>}
      {v && (
        <View style={[s.card, { borderColor: v.verdict === "ok" ? C.ok : C.bad, borderWidth: 2 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name={v.verdict === "ok" ? "checkmark-circle" : "alert-circle"} size={26} color={v.verdict === "ok" ? C.ok : C.bad} />
            <Text style={[s.name, { color: v.verdict === "ok" ? C.ok : C.bad }]}>{verdictT(v)}</Text>
          </View>
          <Text style={s.name}>{v.guestName}</Text>
          <Text style={s.sub}>{dayMonth(v.checkIn)} → {dayMonth(v.checkOut)} · {v.nights} {t("nuit(s)")} · {v.guests} {t("pers.")}</Text>
          {!!v.room && <Text style={s.sub}>{v.room}</Text>}
          <Text style={s.ref}>REF : {v.reference}</Text>
          {v.verdict === "ok" && !v.checkedInAt && <Button label={t("Enregistrer l'arrivée")} onPress={() => check(true)} busy={busy} />}
        </View>
      )}
    </>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingBottom: 10 },
  title: { flex: 1, textAlign: "center", color: C.text, fontFamily: H.bold, fontSize: 18 },
  seg: { flexDirection: "row", marginHorizontal: 16, padding: 5, borderRadius: 16, backgroundColor: C.card2 },
  segItem: { flex: 1, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14 },
  empty: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 20, textAlign: "center", padding: 24 },
  card: { gap: 10, padding: 16, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  name: { flexShrink: 1, color: C.text, fontFamily: F.semibold, fontSize: 16 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  ref: { color: C.muted, fontFamily: F.medium, fontSize: 12 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: C.card2 },
  pillT: { color: C.primary, fontFamily: F.bold, fontSize: 12 },
  call: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  callT: { color: C.primary, fontFamily: F.semibold, fontSize: 15, textDecorationLine: "underline" },
  msg: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: 12, borderRadius: 12, backgroundColor: C.card2 },
  msgT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  roomP: { color: C.primary, fontFamily: H.extrabold, fontSize: 17 },
  edit: { color: C.primary, fontFamily: F.semibold, fontSize: 13 },
  policy: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 14, backgroundColor: C.card2, alignItems: "flex-start" },
  policyT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
}));
