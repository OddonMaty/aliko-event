// Création et modification d'un événement avec billetterie (organisateur). Pas dans la maquette : conçu dans le style de l'éditeur d'invitation.
import { Ionicons } from "@expo/vector-icons";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, uploadFile } from "../../lib/api";
import { useCatalog } from "../../lib/data";
import { PickRow } from "../../lib/editor/pickers";
import { fromIso, toHm, toIso } from "../../lib/editor/types";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Chip, Field } from "../../lib/kit";
import { Details, KIND_FIELDS, LEVELS } from "../../lib/event-kinds";
import { KINDS, OrgDetail } from "../../lib/organizer";
import { C, R, themed, useTheme } from "../../lib/theme";

interface TypeRow { id?: string; name: string; price: string; qty: string; sold: number }

export default function EventForm() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { catalog } = useCatalog();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;

  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [upBusy, setUpBusy] = useState(false);
  const [cover, setCover] = useState("");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("concert");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("");
  const [desc, setDesc] = useState("");
  const [nominative, setNominative] = useState(false);
  const [lock, setLock] = useState(false);
  const [status, setStatus] = useState("draft");
  const [types, setTypes] = useState<TypeRow[]>([{ name: "Standard", price: "10", qty: "100", sold: 0 }]);
  const [commission, setCommission] = useState("");
  const [localCover, setLocalCover] = useState("");
  const [details, setDetails] = useState<Details>({});
  const [refundable, setRefundable] = useState(true);
  // Formation : frais d'inscription (réservent la place) + frais de formation (sur place ou en ligne).
  const [regFee, setRegFee] = useState("10");
  const [tuition, setTuition] = useState("");
  const [tuitionMode, setTuitionMode] = useState<"onsite" | "online">("onsite");
  const [places, setPlaces] = useState("30");
  const [legacy, setLegacy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const d = await api<OrgDetail>(`/api/v1/organizer/events/${id}`);
        const e = d.event;
        const when = new Date(e.startsAt);
        setCover(e.coverUrl ?? ""); setTitle(e.title); setKind(e.kind); setDate(toIso(when)); setTime(toHm(when));
        setVenue(e.venue); setCity(e.city); setDesc(e.description); setNominative(e.nominative); setLock(d.lockNominative); setStatus(e.status);
        setCommission(d.commission);
        setTypes(d.types.map((x) => ({ id: x.id, name: x.name, price: String(x.priceUsdCents / 100), qty: String(x.quantity), sold: x.sold + x.held })));
        const det = (e.details ?? {}) as Details;
        setDetails(det);
        setRefundable(det.refund !== "none");
        if (e.kind === "formation") {
          if (d.types.length === 1) {
            const t0 = d.types[0];
            const online = det.tuitionMode === "online";
            setPlaces(String(t0.quantity));
            setTuitionMode(online ? "online" : "onsite");
            setTuition(det.tuitionUsdCents ? String(Number(det.tuitionUsdCents) / 100) : "");
            setRegFee(det.registrationUsdCents !== undefined ? String(Number(det.registrationUsdCents) / 100) : String(t0.priceUsdCents / 100));
          } else setLegacy(true);
        }
      } catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const setD = (k: string, v: string | number | boolean | undefined) => setDetails((d) => ({ ...d, [k]: v }));
  // Changer de catégorie : on garde ce qui est commun et on repart de zéro sur le reste. Formation : frais d'inscription non remboursables par défaut.
  const changeKind = (k: string) => {
    if (k === kind) return;
    setKind(k);
    setDetails((d) => ({ refund: d.refund }));
    if (!editing) setRefundable(k !== "formation");
  };
  const simpleFormation = kind === "formation" && !legacy;

  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));
  const setType = (i: number, p: Partial<TypeRow>) => setTypes((a) => a.map((x, k) => (k === i ? { ...x, ...p } : x)));

  async function pickPoster() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert(tr("Accès aux photos refusé", "Photo access denied"), tr("Autorisez l'accès aux photos dans les réglages du téléphone.", "Allow photo access in your phone settings."));
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [3, 4], quality: 0.9 });
    if (res.canceled || !res.assets[0]) return;
    setLocalCover(res.assets[0].uri); // visible tout de suite, sans attendre l'envoi
    setUpBusy(true);
    try {
      let uri = res.assets[0].uri;
      try { uri = (await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1400 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG })).uri; } catch { /* on envoie l'original */ }
      setCover(await uploadFile({ uri, name: "affiche.jpg", type: "image/jpeg" }, { kind: "poster" }));
    } catch (e) {
      setLocalCover("");
      Alert.alert(tr("Envoi impossible", "Upload failed"), e instanceof Error ? e.message : "Erreur");
    } finally { setUpBusy(false); }
  }

  // Vérifie tout avant l'envoi et dit précisément quoi corriger.
  function check(): string {
    if (!cover) return tr("Ajoutez l'affiche de l'événement (obligatoire).", "Add the event poster (required).");
    if (title.trim().length < 3) return tr("Donnez un nom à l'événement (3 lettres minimum).", "Give the event a name (3 letters minimum).");
    if (!date || !time) return tr("Indiquez la date et l'heure.", "Enter the date and time.");
    if (!venue.trim()) return tr("Indiquez le lieu de l'événement.", "Enter the event venue.");
    if (simpleFormation) {
      const r = Number(regFee.replace(",", ".")), tu = Number((tuition || "0").replace(",", "."));
      if (!Number.isFinite(r) || r < 0) return tr("Frais d'inscription invalides.", "Invalid registration fee.");
      if (!Number.isFinite(tu) || tu < 0) return tr("Frais de formation invalides.", "Invalid tuition fee.");
      const n = Number(places);
      if (!Number.isInteger(n) || n < 1) return tr("Indiquez le nombre de places.", "Enter the number of seats.");
      return "";
    }
    for (const x of types) {
      if (!x.name.trim()) return tr("Chaque billet doit avoir un nom.", "Every ticket needs a name.");
      const p = Number(x.price.replace(",", "."));
      if (!Number.isFinite(p) || p < 0) return tr(`Prix invalide pour « ${x.name} ».`, `Invalid price for "${x.name}".`);
      const n = Number(x.qty);
      if (!Number.isInteger(n) || n < 1) return tr(`Nombre de places invalide pour « ${x.name} ».`, `Invalid number of seats for "${x.name}".`);
    }
    return "";
  }

  async function save(next: "draft" | "published" | null) {
    if (busy) return;
    const problem = check();
    if (problem) return Alert.alert(tr("À compléter", "To complete"), problem);
    setBusy(true);
    try {
      const dollars = (v: string) => Math.round(Number((v || "0").replace(",", ".")) * 100);
      const reg = dollars(regFee), tui = dollars(tuition);
      const online = tuitionMode === "online" && tui > 0;
      const body = {
        title: title.trim(), description: desc.trim(), kind, venue: venue.trim(), city: city.trim(),
        startsAt: new Date(`${date}T${time}:00`).toISOString(), coverUrl: cover, nominative,
        types: simpleFormation
          ? [{ id: types[0]?.id, name: online ? "Inscription + formation" : "Inscription", priceUsdCents: reg + (online ? tui : 0), quantity: Number(places) }]
          : types.map((x) => ({ id: x.id, name: x.name.trim(), priceUsdCents: Math.round(Number(x.price.replace(",", ".")) * 100), quantity: Number(x.qty) })),
        details: {
          ...Object.fromEntries(Object.entries(details).filter(([k]) => (KIND_FIELDS[kind] ?? []).some((f) => f.key === k))),
          ...(simpleFormation ? { registrationUsdCents: reg, tuitionUsdCents: tui, ...(tui > 0 ? { tuitionMode: online ? "online" : "onsite" } : {}) } : {}),
          ...(refundable ? {} : { refund: "none" }),
        },
        ...(next ? { status: next } : {}),
      };
      if (editing) {
        await api(`/api/events/${id}`, { method: "PUT", body });
        back();
      } else {
        const r = await api<{ id: string }>("/api/v1/events", { method: "POST", body });
        router.replace(`/organisateur/${r.id}`);
      }
    } catch (e) {
      Alert.alert(tr("Enregistrement impossible", "Could not save"), e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(false); }
  }

  const note = commission || catalog?.commission || "";

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{editing ? tr("Modifier l'événement", "Edit event") : tr("Nouvel événement", "New event")}</Text>
          <Text style={s.hSub}>{tr("Billetterie avec QR code d'entrée", "Ticketing with entry QR code")}</Text>
        </View>
      </View>

      {loading ? <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} /> : !!error ? (
        <View style={{ padding: 24, gap: 12 }}><Text style={s.err}>{error}</Text><Button label={tr("Retour", "Back")} onPress={back} /></View>
      ) : (
        <>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 32 }}>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Affiche de l'événement", "Event poster")} <Text style={{ color: C.bad }}>*</Text></Text>
              <Pressable onPress={pickPoster} disabled={upBusy} style={[s.poster, !cover && s.posterEmpty]} accessibilityRole="button" accessibilityLabel={tr("Choisir l'affiche", "Choose the poster")}>
                {localCover || cover ? <Image source={{ uri: localCover || cover }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
                  <View style={{ alignItems: "center", gap: 6 }}>
                    <Ionicons name="image-outline" size={30} color={C.primary} />
                    <Text style={s.posterT}>{tr("Choisir l'affiche", "Choose the poster")}</Text>
                  </View>
                )}
                {upBusy && <View style={s.upOverlay}><ActivityIndicator color="#FFFFFF" /></View>}
                {!!(localCover || cover) && !upBusy && <View style={s.change}><Ionicons name="camera-outline" size={16} color="#FFFFFF" /><Text style={s.changeT}>{tr("Changer", "Change")}</Text></View>}
              </Pressable>
              <Text style={s.hint}>{tr("Format portrait conseillé. Elle s'affiche dans l'app et sur la page publique de l'événement.", "Portrait format recommended. It is shown in the app and on the event's public page.")}</Text>
            </View>

            <Field label={tr("Nom de l'événement", "Event name")} value={title} onChangeText={setTitle} maxLength={120} placeholder={tr("Ex. Concert de Noël", "e.g. Christmas concert")} />

            <View style={{ gap: 8 }}>
              <Text style={s.label}>{tr("Type", "Type")}</Text>
              <View style={s.chips}>{KINDS.map((k) => <Chip key={k.id} label={tr(k.fr, k.en)} selected={kind === k.id} onPress={() => changeKind(k.id)} />)}</View>
            </View>

            <View style={{ flexDirection: "row", gap: 12 }}>
              <PickRow label={tr("Date", "Date")} value={date} placeholder={tr("Choisir", "Choose")} mode="date" icon="calendar-outline" min={fromIso(toIso(new Date()))} onChange={setDate} />
              <PickRow label={tr("Heure", "Time")} value={time} placeholder="19:00" mode="time" icon="time-outline" onChange={setTime} />
            </View>

            <Field label={tr("Lieu", "Venue")} value={venue} onChangeText={setVenue} maxLength={160} placeholder={tr("Nom de la salle ou du lieu", "Venue name")} />
            <Field label={tr("Ville", "City")} value={city} onChangeText={setCity} maxLength={80} />
            <View style={{ gap: 4 }}>
              <Field label={tr("Description", "Description")} value={desc} onChangeText={setDesc} maxLength={3000} multiline />
              <Text style={s.counter}>{desc.length}/3000</Text>
            </View>

            {(KIND_FIELDS[kind] ?? []).length > 0 && (
              <View style={{ gap: 14 }}>
                <Text style={s.h}>{kind === "formation" ? tr("À propos de la formation", "About the training") : kind === "conference" ? tr("À propos de la conférence", "About the conference") : tr("À propos de l'événement", "About the event")}</Text>
                {(KIND_FIELDS[kind] ?? []).map((f) => {
                  const v = details[f.key];
                  if (f.type === "time") return <PickRow key={f.key} label={tr(f.fr, f.en)} value={String(v ?? "")} placeholder="18:00" mode="time" icon="time-outline" onChange={(x) => setD(f.key, x)} />;
                  if (f.type === "date") return <PickRow key={f.key} label={tr(f.fr, f.en)} value={String(v ?? "")} placeholder={tr("Choisir", "Choose")} mode="date" icon="calendar-outline" min={fromIso(date || toIso(new Date()))} onChange={(x) => setD(f.key, x)} />;
                  if (f.type === "level") return (
                    <View key={f.key} style={{ gap: 8 }}>
                      <Text style={s.label}>{tr(f.fr, f.en)}</Text>
                      <View style={s.chips}>{LEVELS.map((l) => <Chip key={l.id} label={tr(l.fr, l.en)} selected={v === l.id} onPress={() => setD(f.key, v === l.id ? undefined : l.id)} />)}</View>
                    </View>
                  );
                  if (f.type === "bool") return (
                    <View key={f.key} style={s.switchRow}>
                      <Text style={[s.label, { flex: 1 }]}>{tr(f.fr, f.en)}</Text>
                      <Switch value={v === true} onValueChange={(x) => setD(f.key, x)} trackColor={{ true: C.primary }} />
                    </View>
                  );
                  return (
                    <View key={f.key} style={{ gap: 4 }}>
                      <Field label={tr(f.fr, f.en)} value={String(v ?? "")} onChangeText={(x) => setD(f.key, f.type === "number" ? x.replace(/\D/g, "").slice(0, 2) : x)} maxLength={f.type === "multiline" ? 600 : 160} multiline={f.type === "multiline"} keyboardType={f.type === "number" ? "number-pad" : "default"} />
                      {!!f.hintFr && <Text style={s.hint}>{tr(f.hintFr, f.hintEn)}</Text>}
                    </View>
                  );
                })}
              </View>
            )}

            {simpleFormation ? (
              <View style={{ gap: 12 }}>
                <Text style={s.h}>{tr("Prix de la formation", "Training fees")}</Text>
                <View style={s.typeCard}>
                  <Field label={tr("Frais d'inscription ($)", "Registration fee ($)")} value={regFee} onChangeText={setRegFee} keyboardType="decimal-pad" />
                  <Text style={s.hint}>{tr("Payés en ligne pour réserver la place. Mettez 0 si l'inscription est gratuite.", "Paid online to reserve the seat. Enter 0 if registration is free.")}</Text>
                  <Field label={tr("Frais de formation ($)", "Tuition fee ($)")} value={tuition} onChangeText={setTuition} keyboardType="decimal-pad" placeholder={tr("Optionnel", "Optional")} />
                  {Number((tuition || "0").replace(",", ".")) > 0 && (
                    <View style={{ gap: 8 }}>
                      <Text style={s.label}>{tr("Où se paient les frais de formation ?", "Where is the tuition fee paid?")}</Text>
                      <View style={s.chips}>
                        <Chip label={tr("Sur place, au centre", "On site, at the centre")} selected={tuitionMode === "onsite"} onPress={() => setTuitionMode("onsite")} />
                        <Chip label={tr("En ligne, avec l'inscription", "Online, with registration")} selected={tuitionMode === "online"} onPress={() => setTuitionMode("online")} />
                      </View>
                      <Text style={s.hint}>
                        {tuitionMode === "online"
                          ? tr("L'étudiant paie l'inscription et la formation en un seul billet « Inscription + formation ».", "The student pays registration and tuition in one \"Registration + training\" ticket.")
                          : tr("L'étudiant paie seulement l'inscription en ligne. Les frais de formation sont affichés sur la fiche et réglés au centre.", "The student only pays registration online. The tuition fee is shown on the page and paid at the centre.")}
                      </Text>
                    </View>
                  )}
                  <Field label={tr("Nombre de places", "Number of seats")} value={places} onChangeText={(v) => setPlaces(v.replace(/\D/g, ""))} keyboardType="number-pad" />
                </View>
                {!!note && <Text style={s.hint}>{tr(`Commission d'Aliko Event : ${note}, retenue sur les montants payés en ligne.`, `Aliko Event commission: ${note}, deducted from amounts paid online.`)}</Text>}
              </View>
            ) : (
            <View style={{ gap: 10 }}>
              <Text style={s.h}>{tr("Billets", "Tickets")}</Text>
              {types.map((x, i) => (
                <View key={x.id ?? i} style={s.typeCard}>
                  <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
                    <View style={{ flex: 1 }}><Field label={tr("Nom du billet", "Ticket name")} value={x.name} onChangeText={(v) => setType(i, { name: v })} maxLength={60} placeholder="VIP" /></View>
                    <Pressable
                      onPress={() => setTypes((a) => a.filter((_, k) => k !== i))}
                      disabled={types.length === 1 || x.sold > 0}
                      style={[s.del, (types.length === 1 || x.sold > 0) && { opacity: 0.35 }]} hitSlop={6}
                      accessibilityRole="button" accessibilityLabel={tr("Supprimer ce billet", "Remove this ticket")}
                    ><Ionicons name="trash-outline" size={20} color={C.bad} /></Pressable>
                  </View>
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ flex: 1 }}><Field label={tr("Prix ($)", "Price ($)")} value={x.price} onChangeText={(v) => setType(i, { price: v })} keyboardType="decimal-pad" /></View>
                    <View style={{ flex: 1 }}><Field label={tr("Places", "Seats")} value={x.qty} onChangeText={(v) => setType(i, { qty: v.replace(/\D/g, "") })} keyboardType="number-pad" /></View>
                  </View>
                  {x.sold > 0 && <Text style={s.hint}>{tr(`${x.sold} déjà vendu(s) ou réservé(s) : ce billet ne peut plus être supprimé.`, `${x.sold} already sold or reserved: this ticket can no longer be removed.`)}</Text>}
                </View>
              ))}
              {types.length < 8 && (
                <Button variant="secondary" label={tr("Ajouter un type de billet", "Add a ticket type")} icon={<Ionicons name="add" size={20} color={C.primary} />}
                  onPress={() => setTypes((a) => [...a, { name: "", price: "10", qty: "50", sold: 0 }])} />
              )}
              <Text style={s.hint}>
                {tr("Mettez 0 pour un billet gratuit.", "Enter 0 for a free ticket.")}
                {note ? ` ${tr(`Commission d'Aliko Event : ${note}, retenue sur chaque billet vendu.`, `Aliko Event commission: ${note}, deducted from each ticket sold.`)}` : ""}
              </Text>
            </View>

            )}

            <View style={s.switchRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.label}>{tr("Billets nominatifs", "Named tickets")}</Text>
                <Text style={s.hint}>
                  {lock
                    ? tr("Non modifiable : des billets sont déjà vendus.", "Cannot be changed: tickets have already been sold.")
                    : tr("L'acheteur indique le nom de chaque personne, affiché au contrôle d'entrée. Sinon, billets au porteur.", "The buyer enters each person's name, shown at the entry check. Otherwise tickets are bearer tickets.")}
                </Text>
              </View>
              <Switch value={nominative} onValueChange={setNominative} disabled={lock} trackColor={{ true: C.primary }} />
            </View>
            <View style={s.switchRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.label}>{tr("Billets remboursables", "Refundable tickets")}</Text>
                <Text style={s.hint}>
                  {refundable
                    ? tr("L'acheteur peut annuler lui-même jusqu'à la date limite fixée par Aliko Event, et il est remboursé.", "The buyer can cancel by themselves until the deadline set by Aliko Event, and is refunded.")
                    : tr("Non remboursable : seule l'annulation de l'événement par vous rembourse les acheteurs.", "Non-refundable: buyers are only refunded if you cancel the event.")}
                </Text>
              </View>
              <Switch value={refundable} onValueChange={setRefundable} trackColor={{ true: C.primary }} />
            </View>
          </ScrollView>

          <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
            {editing ? (
              <Button label={tr("Enregistrer les modifications", "Save changes")} onPress={() => save(null)} busy={busy} style={{ flex: 1 }} />
            ) : (
              <>
                <Button variant="secondary" label={tr("Brouillon", "Draft")} onPress={() => save("draft")} disabled={busy || upBusy} style={{ flex: 1 }} />
                <Button label={tr("Publier", "Publish")} onPress={() => save("published")} busy={busy} disabled={upBusy} style={{ flex: 1.4 }} />
              </>
            )}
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
  counter: { color: C.muted, fontFamily: F.regular, fontSize: 11, textAlign: "right" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  poster: { width: 168, aspectRatio: 3 / 4, borderRadius: R.card, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: C.card2 },
  posterEmpty: { borderWidth: 1.5, borderStyle: "dashed", borderColor: C.primary },
  posterT: { color: C.primary, fontFamily: F.bold, fontSize: 13 },
  upOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  change: { position: "absolute", bottom: 8, right: 8, flexDirection: "row", gap: 4, alignItems: "center", backgroundColor: "rgba(0,0,0,0.6)", borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5 },
  changeT: { color: "#FFFFFF", fontFamily: F.bold, fontSize: 12 },
  typeCard: { backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 12, borderWidth: 1, borderColor: C.border },
  del: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: R.field, backgroundColor: C.card2 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 14, borderWidth: 1, borderColor: C.border },
  bar: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
}));
