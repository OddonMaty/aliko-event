// Détail d'un départ pour la compagnie : ventes, classes, liste complète des passagers (téléphone, pièce, contact d'urgence),
// mise en vente, annulation avec remboursement de tous les acheteurs, accès à l'embarquement.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, usd } from "../../lib/api";
import { CompanyTripDetail } from "../../lib/company";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Field } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { dayLong, delayLabel, hhmm, hhmmPlus, ID_TYPES } from "../../lib/transport";

export default function DepartDetail() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<CompanyTripDetail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("");
  const [reason, setReason] = useState("");
  const [delayMin, setDelayMin] = useState("");
  const [delayNote, setDelayNote] = useState("");
  const [editId, setEditId] = useState("");
  const [ePrice, setEPrice] = useState("");
  const [eQty, setEQty] = useState("");
  const [adding, setAdding] = useState(false);
  const [nName, setNName] = useState("");
  const [nPrice, setNPrice] = useState("");
  const [nQty, setNQty] = useState("");

  const load = useCallback(async () => {
    try { setD(await api<CompanyTripDetail>(`/api/v1/transport/company/trips/${id}`)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [id, tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/compagnie"));
  const idLabel = (k: string) => { const x = ID_TYPES.find((i) => i.id === k); return x ? tr(x.fr, x.en) : tr("Pièce", "ID"); };

  const list = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (d?.passengers ?? []).filter((p) => !f || p.name.toLowerCase().includes(f) || p.phone.includes(f) || p.idNumber.toLowerCase().includes(f));
  }, [d, filter]);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try { await api(`/api/v1/transport/company/trips/${id}`, { method: "PATCH", body }); await load(); }
    catch (e) { Alert.alert(tr("Action impossible", "Action failed"), e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  }

  function askCancel() {
    if (!d) return;
    const n = d.sales.orders;
    Alert.alert(
      tr("Annuler ce départ ?", "Cancel this trip?"),
      n > 0
        ? tr(`${n} commande(s) payée(s) seront remboursées automatiquement (${usd(d.sales.grossUsdCents)}) et les voyageurs prévenus. Cette action est définitive.`, `${n} paid order(s) will be refunded automatically (${usd(d.sales.grossUsdCents)}) and travellers notified. This cannot be undone.`)
        : tr("Le départ ne sera plus proposé aux voyageurs. Cette action est définitive.", "The trip will no longer be offered to travellers. This cannot be undone."),
      [
        { text: tr("Garder le départ", "Keep the trip"), style: "cancel" },
        { text: tr("Annuler le départ", "Cancel the trip"), style: "destructive", onPress: async () => {
          setBusy(true);
          try { await api(`/api/v1/transport/company/trips/${id}/cancel`, { method: "POST", body: { reason: reason.trim() } }); await load(); }
          catch (e) { Alert.alert(tr("Annulation impossible", "Could not cancel"), e instanceof Error ? e.message : "Erreur"); }
          finally { setBusy(false); }
        } },
      ],
    );
  }

  async function share() {
    if (!d) return;
    const head = `${d.trip.fromCity} → ${d.trip.toCity} · ${dayLong(d.trip.departsAt)} ${hhmm(d.trip.departsAt)} · ${d.trip.vessel}`;
    const rows = d.passengers.map((p, i) => `${i + 1}. ${p.name} · ${p.className} · ${idLabel(p.idType)} ${p.idNumber} · ${p.phone} · ${tr("Urgence", "Emergency")}: ${p.emergencyName} ${p.emergencyPhone}`);
    try { await Share.share({ message: `${tr("Manifeste", "Manifest")} — ${head}\n\n${rows.join("\n")}` }); } catch { /* fermé */ }
  }

  async function announce(minutes: number) {
    setBusy(true);
    try {
      const r = await api<{ notified: number }>(`/api/v1/transport/company/trips/${id}/delay`, { method: "POST", body: { minutes, note: delayNote.trim() } });
      setDelayMin(""); setDelayNote(""); await load();
      Alert.alert(minutes > 0 ? tr("Retard annoncé", "Delay announced") : tr("Retard levé", "Delay cleared"), tr(`${r.notified} voyageur(s) prévenu(s) par e-mail.`, `${r.notified} traveller(s) notified by email.`));
    } catch (e) { Alert.alert(tr("Action impossible", "Action failed"), e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  }
  const money = (v: string) => Math.round(Number(v.replace(",", ".")) * 100);
  function startEdit(c: CompanyTripDetail["classes"][number]) { setEditId(c.id); setEPrice((c.priceUsdCents / 100).toFixed(2)); setEQty(String(c.quantity)); }
  async function saveEdit(c: CompanyTripDetail["classes"][number]) {
    const price = money(ePrice), qty = Number(eQty);
    if (!Number.isInteger(qty) || qty < 1) return Alert.alert(tr("Places invalides", "Invalid seats"), tr("Indiquez un nombre de places d'au moins 1.", "Enter at least 1 seat."));
    const row: Record<string, unknown> = { id: c.id, quantity: qty };
    if (c.sold === 0) { if (!Number.isFinite(price) || price < 50) return Alert.alert(tr("Prix invalide", "Invalid price"), tr("Minimum 0,50 $.", "Minimum $0.50.")); row.priceUsdCents = price; }
    await patch({ classes: [row] });
    setEditId("");
  }
  function askRemove(c: CompanyTripDetail["classes"][number]) {
    Alert.alert(tr("Supprimer cette classe ?", "Remove this class?"), c.name, [
      { text: tr("Annuler", "Cancel"), style: "cancel" },
      { text: tr("Supprimer", "Remove"), style: "destructive", onPress: () => patch({ removeClassIds: [c.id] }) },
    ]);
  }
  async function addClass() {
    const price = money(nPrice), qty = Number(nQty);
    if (nName.trim().length < 2) return Alert.alert(tr("Nom manquant", "Missing name"), tr("Donnez un nom à la classe.", "Give the class a name."));
    if (!Number.isFinite(price) || price < 50) return Alert.alert(tr("Prix invalide", "Invalid price"), tr("Minimum 0,50 $.", "Minimum $0.50."));
    if (!Number.isInteger(qty) || qty < 1) return Alert.alert(tr("Places invalides", "Invalid seats"), tr("Indiquez un nombre de places d'au moins 1.", "Enter at least 1 seat."));
    await patch({ addClasses: [{ name: nName.trim(), priceUsdCents: price, quantity: qty }] });
    setAdding(false); setNName(""); setNPrice(""); setNQty("");
  }

  const t = d?.trip;
  const cancelled = t?.status === "cancelled";
  const stLabel = t?.status === "published" ? tr("En vente", "On sale") : t?.status === "draft" ? tr("Brouillon", "Draft") : tr("Annulé", "Cancelled");

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle} numberOfLines={1}>{t ? `${t.fromCity} → ${t.toCity}` : tr("Départ", "Trip")}</Text>
          <Text style={s.hSub} numberOfLines={1}>{t ? `${t.vessel} · ${t.company}` : "…"}</Text>
        </View>
      </View>

      {!d && !error ? <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} /> : !d ? (
        <View style={{ padding: 24, gap: 12 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
          <View style={s.card}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={s.h}>{dayLong(d.trip.departsAt)}</Text>
              <Text style={[s.badge, d.trip.status === "published" && { color: C.onPrimary, backgroundColor: C.primary }]}>{stLabel}</Text>
            </View>
            <Text style={s.sub}>{tr("Départ", "Departure")} {hhmm(d.trip.departsAt)} · {tr("arrivée prévue", "expected arrival")} {hhmm(d.trip.arrivesAt)} · {d.trip.stops === 0 ? tr("direct", "direct") : tr(`${d.trip.stops} escale(s)`, `${d.trip.stops} stop(s)`)}</Text>
            {!!(d.trip.fromPlace || d.trip.toPlace) && <Text style={s.sub}>{d.trip.fromPlace || d.trip.fromCity} → {d.trip.toPlace || d.trip.toCity}</Text>}
            {!!d.trip.notes && <Text style={s.sub}>{d.trip.notes}</Text>}
            {cancelled && <Text style={[s.sub, { color: C.bad, fontFamily: F.semibold }]}>{tr("Départ annulé", "Trip cancelled")}{d.trip.cancelReason ? ` · ${d.trip.cancelReason}` : ""}</Text>}
          </View>

          <View style={s.card}>
            <Text style={s.h}>{tr("Ventes", "Sales")}</Text>
            <View style={s.grid}>
              <Stat label={tr("Billets vendus", "Tickets sold")} value={String(d.passengers.length)} />
              <Stat label={tr("Encaissé", "Collected")} value={usd(d.sales.grossUsdCents)} />
              <Stat label={tr("Commission Aliko", "Aliko commission")} value={usd(d.sales.commissionUsdCents)} />
              <Stat label={tr("Net compagnie", "Company net")} value={usd(d.sales.netUsdCents)} />
            </View>
            {d.sales.refundedUsdCents > 0 && <Text style={s.sub}>{tr(`Remboursé : ${usd(d.sales.refundedUsdCents)}`, `Refunded: ${usd(d.sales.refundedUsdCents)}`)}{d.sales.refundPendingUsdCents > 0 ? tr(` (dont ${usd(d.sales.refundPendingUsdCents)} en cours de restitution)`, ` (${usd(d.sales.refundPendingUsdCents)} still being returned)`) : ""}</Text>}
          </View>

          <View style={s.card}>
            <Text style={s.h}>{tr("Classes", "Classes")}</Text>
            {d.classes.map((c) => (
              <View key={c.id} style={{ gap: 8 }}>
                <View style={s.classRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{c.name}</Text>
                    <Text style={s.sub}>{tr(`${c.sold} vendu(s) sur ${c.quantity}`, `${c.sold} sold of ${c.quantity}`)}</Text>
                  </View>
                  <Text style={s.price}>{usd(c.priceUsdCents)}</Text>
                  {!cancelled && editId !== c.id && (
                    <Pressable onPress={() => startEdit(c)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Modifier cette classe", "Edit this class")} style={s.miniBtn}><Ionicons name="create-outline" size={18} color={C.primary} /></Pressable>
                  )}
                </View>
                {editId === c.id && (
                  <View style={s.editBox}>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <View style={{ flex: 1 }}><Field label={tr("Prix ($)", "Price ($)")} value={ePrice} onChangeText={setEPrice} keyboardType="decimal-pad" editable={c.sold === 0} /></View>
                      <View style={{ flex: 1 }}><Field label={tr("Places", "Seats")} value={eQty} onChangeText={(v) => setEQty(v.replace(/\D/g, ""))} keyboardType="number-pad" /></View>
                    </View>
                    {c.sold > 0 && <Text style={s.sub}>{tr(`Le prix ne change plus (${c.sold} billet(s) vendu(s)). Les places ne peuvent pas descendre sous ${c.sold}.`, `The price is locked (${c.sold} ticket(s) sold). Seats cannot go below ${c.sold}.`)}</Text>}
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Button variant="secondary" label={tr("Annuler", "Cancel")} onPress={() => setEditId("")} style={{ flex: 1 }} />
                      <Button label={tr("Enregistrer", "Save")} onPress={() => saveEdit(c)} busy={busy} style={{ flex: 1 }} />
                    </View>
                    {c.sold === 0 && d.classes.length > 1 && <Button variant="ghost" label={tr("Supprimer cette classe", "Remove this class")} onPress={() => askRemove(c)} />}
                  </View>
                )}
              </View>
            ))}
            {!cancelled && d.classes.length < 6 && (adding ? (
              <View style={s.editBox}>
                <Field label={tr("Nom de la classe", "Class name")} value={nName} onChangeText={setNName} maxLength={40} placeholder="VIP, Standard…" />
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}><Field label={tr("Prix ($)", "Price ($)")} value={nPrice} onChangeText={setNPrice} keyboardType="decimal-pad" /></View>
                  <View style={{ flex: 1 }}><Field label={tr("Places", "Seats")} value={nQty} onChangeText={(v) => setNQty(v.replace(/\D/g, ""))} keyboardType="number-pad" /></View>
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button variant="secondary" label={tr("Annuler", "Cancel")} onPress={() => setAdding(false)} style={{ flex: 1 }} />
                  <Button label={tr("Ajouter", "Add")} onPress={addClass} busy={busy} style={{ flex: 1 }} />
                </View>
              </View>
            ) : (
              <Button variant="secondary" label={tr("Ajouter une classe", "Add a class")} icon={<Ionicons name="add" size={20} color={C.primary} />} onPress={() => setAdding(true)} />
            ))}
          </View>

          {!cancelled && (
            <View style={{ gap: 10 }}>
              {d.trip.status === "draft" && <Button label={tr("Mettre en vente", "Put on sale")} onPress={() => patch({ action: "publish" })} busy={busy} />}
              {d.trip.status === "published" && (
                <>
                  <Button label={tr("Contrôler l'embarquement", "Check boarding")} icon={<Ionicons name="qr-code-outline" size={20} color={C.onPrimary} />} onPress={() => router.push(`/embarquement/${id}`)} />
                  {d.passengers.length === 0 && <Button variant="secondary" label={tr("Retirer de la vente", "Take off sale")} onPress={() => patch({ action: "unpublish" })} busy={busy} />}
                </>
              )}
            </View>
          )}

          {d.trip.status === "published" && (
            <View style={s.card}>
              <Text style={s.h}>{tr("Retard", "Delay")}</Text>
              {d.trip.delayMinutes > 0 ? (
                <Text style={[s.sub, { color: C.bad, fontFamily: F.semibold }]}>{tr("Retard annoncé", "Delay announced")} : {delayLabel(d.trip.delayMinutes)} · {tr("départ vers", "departure around")} {hhmmPlus(d.trip.departsAt, d.trip.delayMinutes)}{d.trip.delayNote ? ` · ${d.trip.delayNote}` : ""}</Text>
              ) : (
                <Text style={s.sub}>{tr("Prévenez les voyageurs : ils le voient dans la recherche et Mes Pass, et reçoivent un e-mail. À partir de 2 h de retard, ils peuvent annuler et être remboursés.", "Warn travellers: they see it in search and My Passes, and get an email. From 2 hours of delay, they can cancel and be refunded.")}</Text>
              )}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {[15, 30, 60, 120, 180].map((m) => (
                  <Pressable key={m} onPress={() => setDelayMin(String(m))} accessibilityRole="button" style={[s.pill, delayMin === String(m) && { backgroundColor: C.primary }]}>
                    <Text style={[s.pillT, delayMin === String(m) && { color: C.onPrimary }]}>{delayLabel(m)}</Text>
                  </Pressable>
                ))}
              </View>
              <Field label={tr("Retard en minutes", "Delay in minutes")} value={delayMin} onChangeText={(v) => setDelayMin(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" />
              <Field label={tr("Message (facultatif)", "Message (optional)")} value={delayNote} onChangeText={setDelayNote} maxLength={200} placeholder={tr("Ex. attente du carburant", "e.g. waiting for fuel")} />
              <Button label={tr("Annoncer le retard", "Announce the delay")} onPress={() => {
                const m = Number(delayMin);
                if (!Number.isInteger(m) || m < 1 || m > 1440) return Alert.alert(tr("Retard invalide", "Invalid delay"), tr("Indiquez entre 1 et 1440 minutes.", "Enter between 1 and 1440 minutes."));
                announce(m);
              }} busy={busy} />
              {d.trip.delayMinutes > 0 && <Button variant="secondary" label={tr("Lever le retard", "Clear the delay")} onPress={() => announce(0)} busy={busy} />}
            </View>
          )}

          <View style={s.card}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={s.h}>{tr(`Passagers (${d.passengers.length})`, `Passengers (${d.passengers.length})`)}</Text>
              {d.passengers.length > 0 && (
                <Pressable onPress={share} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Partager la liste", "Share the list")} style={s.shareBtn}>
                  <Ionicons name="share-outline" size={18} color={C.primary} /><Text style={s.shareT}>{tr("Partager", "Share")}</Text>
                </Pressable>
              )}
            </View>
            {d.passengers.length > 5 && <TextInput value={filter} onChangeText={setFilter} placeholder={tr("Chercher un nom, un numéro…", "Search a name, number…")} placeholderTextColor={C.muted} style={s.search} autoCorrect={false} />}
            {d.passengers.length === 0 && <Text style={s.sub}>{tr("Aucun billet vendu pour l'instant.", "No tickets sold yet.")}</Text>}
            {list.map((p) => (
              <View key={p.code} style={s.pax}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Text style={[s.name, { flex: 1 }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={[s.badge, p.status === "boarded" && { color: C.onPrimary, backgroundColor: C.primary }]}>{p.status === "boarded" ? tr("Embarqué", "Boarded") : p.className}</Text>
                </View>
                <Text style={s.sub}>{idLabel(p.idType)} {p.idNumber}</Text>
                <Pressable onPress={() => Linking.openURL(`tel:${p.phone.replace(/\s/g, "")}`)} hitSlop={6} accessibilityRole="link"><Text style={[s.sub, { color: C.primary }]}>{p.phone}</Text></Pressable>
                <Text style={s.sub}>{tr("Urgence", "Emergency")} : {p.emergencyName} · {p.emergencyPhone}</Text>
              </View>
            ))}
          </View>

          {!cancelled && (
            <View style={[s.card, { borderColor: C.bad }]}>
              <Text style={[s.h, { color: C.bad }]}>{tr("Annuler ce départ", "Cancel this trip")}</Text>
              <Text style={s.sub}>{tr("Tous les acheteurs sont remboursés automatiquement et prévenus par e-mail.", "All buyers are refunded automatically and notified by email.")}</Text>
              <Field label={tr("Motif (facultatif)", "Reason (optional)")} value={reason} onChangeText={setReason} maxLength={300} placeholder={tr("Ex. panne du bateau", "e.g. engine failure")} />
              <Button variant="secondary" label={tr("Annuler le départ", "Cancel the trip")} onPress={askCancel} busy={busy} />
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statV}>{value}</Text>
      <Text style={s.sub}>{label}</Text>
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
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  h: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  price: { color: C.primary, fontFamily: H.bold, fontSize: 16 },
  badge: { color: C.muted, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 11, paddingHorizontal: 9, paddingVertical: 4, borderRadius: R.pill, overflow: "hidden", alignSelf: "flex-start" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: { width: "47%", backgroundColor: C.card2, borderRadius: R.field, padding: 12, gap: 2 },
  statV: { color: C.text, fontFamily: H.extrabold, fontSize: 18 },
  miniBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  editBox: { gap: 12, backgroundColor: C.card2, borderRadius: R.field, padding: 12 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, backgroundColor: C.card2 },
  pillT: { color: C.text, fontFamily: F.semibold, fontSize: 13 },
  classRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  shareBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.pill, backgroundColor: C.card2 },
  shareT: { color: C.primary, fontFamily: F.semibold, fontSize: 13 },
  search: { height: 44, borderRadius: R.field, backgroundColor: C.field, color: C.text, fontFamily: F.regular, fontSize: 14, paddingHorizontal: 14 },
  pax: { gap: 2, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.border },
}));
