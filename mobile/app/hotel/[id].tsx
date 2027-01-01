// Détail d'un hôtel (maquette « d_tail_h_tel ») : galerie, équipements, dates, chambre, total estimé, demande de réservation.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Dimensions, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PickRow } from "../../lib/editor/pickers";
import { fromIso, toIso } from "../../lib/editor/types";
import { api } from "../../lib/api";
import { useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { addDays, amenityIcon, nightsBetween, type HotelData } from "../../lib/hotels";
import { HeartButton } from "../../lib/favorites";
import { useI18n } from "../../lib/i18n";
import { Button, Field } from "../../lib/kit";
import { C, themed, useTheme } from "../../lib/theme";
import { cdf, fc, price, withCountry } from "../../lib/transport";
import { requireAccount } from "../../lib/session";

const W = Dimensions.get("window").width;

export default function HotelScreen() {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const me = useMe();
  const p = useLocalSearchParams<{ id: string; checkIn?: string; checkOut?: string; guests?: string }>();
  const today = toIso(new Date());
  const [d, setD] = useState<HotelData | null>(null);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState(p.checkIn && p.checkIn >= today ? p.checkIn : addDays(today, 1));
  const [checkOut, setCheckOut] = useState(p.checkOut && p.checkOut > (p.checkIn ?? "") ? p.checkOut : addDays(today, 2));
  const [guests, setGuests] = useState(Math.max(1, Math.min(10, Number(p.guests) || 2)));
  const [roomId, setRoomId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [currency, setCurrency] = useState<"USD" | "CDF">("USD");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    api<HotelData>(`/api/v1/hotels/${p.id}`).then((r) => { setD(r); if (r.rooms[0]) setRoomId(r.rooms[0].id); }).catch((e) => setError(e instanceof Error ? e.message : t("Erreur réseau")));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);
  const myName = me?.name;
  useEffect(() => { if (myName) setName((v) => v || myName); }, [myName]);

  const room = useMemo(() => d?.rooms.find((r) => r.id === roomId) ?? null, [d, roomId]);
  const nights = nightsBetween(checkIn, checkOut);
  const total = room ? room.priceUsdCents * Math.max(0, nights) : 0;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/explorer"));
  const pickIn = (v: string) => { setCheckIn(v); if (v >= checkOut) setCheckOut(addDays(v, 1)); };
  const pickOut = (v: string) => setCheckOut(v > checkIn ? v : addDays(checkIn, 1));

  if (!d) {
    return (
      <View style={[s.root, { justifyContent: "center", padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        {error ? <View style={{ gap: 12 }}><Text style={s.err}>{error}</Text><Button label={t("Retour")} variant="secondary" onPress={back} /></View> : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }
  const h = d.hotel;

  async function send() {
    if (!d) return;
    if (!(await requireAccount("Connectez-vous pour envoyer une demande de réservation.", `/hotel/${h.id}`))) return;
    if (room && guests > room.capacity) { Alert.alert(t("À compléter"), t(`Cette chambre accepte ${room.capacity} personne(s) au maximum`, `This room sleeps ${room.capacity} at most`)); return; }
    if (nights < 1) { Alert.alert(t("À compléter"), t("La date de départ doit suivre la date d'arrivée")); return; }
    if (nights > d.maxNights) { Alert.alert(t("À compléter"), t(`Séjour limité à ${d.maxNights} nuits`, `Stay limited to ${d.maxNights} nights`)); return; }
    if (name.trim().length < 2) { Alert.alert(t("À compléter"), t("Indiquez le nom du client")); return; }
    if (phone.replace(/\D/g, "").length < 8) { Alert.alert(t("À compléter"), t("Indiquez un numéro de téléphone valide")); return; }
    setBusy(true);
    try {
      await api(`/api/v1/hotels/${h.id}/book`, { method: "POST", body: { roomId, checkIn, checkOut, guests, guestName: name.trim(), phone: withCountry(phone), note: note.trim() } });
      Alert.alert(t("Demande envoyée"), t("L'hôtel va confirmer votre séjour. Suivez la réponse dans Mes Pass."), [{ text: "OK", onPress: () => router.replace("/(tabs)/mes-pass") }]);
    } catch (e) {
      Alert.alert(t("Envoi impossible"), e instanceof Error ? e.message : t("Erreur réseau"));
    } finally { setBusy(false); }
  }

  const money = currency === "USD" ? price(total) : fc(cdf(total, d.rate));
  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <View>
          {h.photos.length > 0 ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}>
              {h.photos.map((u) => <Image key={u} source={{ uri: u }} style={{ width: W, height: 260, backgroundColor: C.card2 }} />)}
            </ScrollView>
          ) : <View style={[s.noPhoto, { height: 220 }]}><Ionicons name="bed-outline" size={48} color={C.muted} /></View>}
          <Pressable onPress={back} hitSlop={8} style={[s.round, { top: insets.top + 8, left: 16 }]} accessibilityRole="button" accessibilityLabel={t("Retour")}><Ionicons name="arrow-back" size={22} color={C.text} /></Pressable>
          <HeartButton item={{ kind: "hotel", id: h.id, data: { id: h.id, name: h.name, city: h.city, address: h.address, stars: h.stars, amenities: h.amenities, photo: h.photos[0] ?? null, photos: h.photos.length, fromUsdCents: d.rooms.length ? Math.min(...d.rooms.map((r) => r.priceUsdCents)) : null, rooms: d.rooms.length } }} size={42} style={{ position: "absolute", top: insets.top + 8, right: 16 }} />
          {h.photos.length > 1 && <View style={s.dots} pointerEvents="none">{h.photos.map((u, i) => <View key={u} style={[s.dot, i === page && s.dotOn]} />)}</View>}
          {h.photos.length > 1 && <View style={s.counter}><Text style={s.counterT}>{page + 1}/{h.photos.length}</Text></View>}
        </View>

        <View style={{ padding: 20, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={s.badge}><Ionicons name="shield-checkmark" size={14} color={C.primary} /><Text style={s.badgeT}>{t("Vérifié")}</Text></View>
              <View style={{ flexDirection: "row", gap: 2 }}>{Array.from({ length: h.stars }, (_, i) => <Ionicons key={i} name="star" size={15} color={C.primary} />)}</View>
            </View>
            <Text style={s.h1}>{h.name}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Ionicons name="location-outline" size={16} color={C.muted} /><Text style={s.where}>{[h.address, h.city].filter(Boolean).join(", ")}</Text></View>
          </View>

          {!!h.description && <Text style={s.body}>{h.description}</Text>}

          {h.amenities.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={s.h2}>{t("Équipements")}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {h.amenities.map((a) => <View key={a} style={s.am}><Ionicons name={amenityIcon(a)} size={16} color={C.primary} /><Text style={s.amT}>{t(a)}</Text></View>)}
              </View>
            </View>
          )}

          <View style={{ gap: 12 }}>
            <Text style={s.h2}>{t("Dates du séjour")}</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <PickRow label={t("Arrivée")} value={checkIn} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(today)} onChange={pickIn} />
              <PickRow label={t("Départ")} value={checkOut} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(addDays(checkIn, 1))} onChange={pickOut} />
            </View>
            <View style={s.guestRow}>
              <Text style={s.lbl}>{t("Personnes")}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Pressable onPress={() => setGuests((v) => Math.max(1, v - 1))} disabled={guests <= 1} hitSlop={6} style={[s.stepBtn, guests <= 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Retirer une personne")}><Ionicons name="remove" size={20} color={C.primary} /></Pressable>
                <Text style={s.stepT}>{guests}</Text>
                <Pressable onPress={() => setGuests((v) => Math.min(10, v + 1))} disabled={guests >= 10} hitSlop={6} style={[s.stepBtn, guests >= 10 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Ajouter une personne")}><Ionicons name="add" size={20} color={C.primary} /></Pressable>
              </View>
            </View>
            <View style={s.policy}>
              <Ionicons name="information-circle-outline" size={20} color={C.primary} />
              <Text style={s.policyT}>{t("Aucun paiement en ligne. Vous pouvez annuler votre demande à tout moment depuis Mes Pass ; le séjour se règle directement à l'hôtel.")}</Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text style={s.h2}>{t("Choisir une chambre")}</Text>
            {d.rooms.length === 0 && <Text style={s.body}>{t("Les chambres seront bientôt détaillées. Vous pouvez déjà envoyer une demande.")}</Text>}
            {d.rooms.map((r) => {
              const on = r.id === roomId;
              const tooSmall = guests > r.capacity;
              return (
                <Pressable key={r.id} onPress={() => setRoomId(r.id)} style={[s.room, on && { borderColor: C.primary, backgroundColor: C.card2 }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                  <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? C.primary : C.muted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.roomT}>{r.name}</Text>
                    <Text style={s.roomS}>{t(`${r.capacity} pers. max`, `Up to ${r.capacity} guests`)}{tooSmall ? ` · ${t("trop petite pour votre groupe")}` : ""}</Text>
                    {!!r.description && <Text style={s.roomS} numberOfLines={2}>{r.description}</Text>}
                  </View>
                  <View style={{ alignItems: "flex-end" }}><Text style={s.roomP}>{price(r.priceUsdCents)}</Text><Text style={s.roomS}>/ {t("nuit")}</Text></View>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 12 }}>
            <Text style={s.h2}>{t("Vos coordonnées")}</Text>
            <Field label={t("Nom du client")} value={name} onChangeText={setName} autoCapitalize="words" />
            <View style={{ gap: 6 }}>
              <Text style={s.lbl}>{t("Numéro de téléphone")}</Text>
              <View style={s.phoneRow}>
                <Text style={s.cc}>+243</Text>
                <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="990000000" placeholderTextColor={C.muted} style={s.phoneIn} accessibilityLabel={t("Numéro de téléphone")} />
              </View>
            </View>
            <Field label={t("Message pour l'hôtel (facultatif)")} value={note} onChangeText={setNote} multiline maxLength={500} placeholder={t("Heure d'arrivée, besoins particuliers…")} />
          </View>
        </View>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={s.totalL}>{nights > 0 ? t(`Total estimé · ${nights} nuit(s)`, `Estimated total · ${nights} night(s)`) : t("Total estimé")}</Text>
          <Text style={s.totalV}>{room ? money : "—"}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {(["USD", "CDF"] as const).map((c) => (
              <Pressable key={c} onPress={() => setCurrency(c)} accessibilityRole="button" accessibilityState={{ selected: currency === c }} style={[s.cur, currency === c && { backgroundColor: C.primary, borderColor: C.primary }]}>
                <Text style={{ color: currency === c ? C.onPrimary : C.text, fontFamily: F.bold, fontSize: 12 }}>{c}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Button label={t("Envoyer la demande")} icon={<Ionicons name="paper-plane-outline" size={20} color={C.onPrimary} />} onPress={send} busy={busy} style={{ flex: 1.3 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14 },
  noPhoto: { backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  round: { position: "absolute", width: 42, height: 42, borderRadius: 21, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  dots: { position: "absolute", left: 0, right: 0, bottom: 16, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.55)" },
  dotOn: { width: 20, backgroundColor: "#FFFFFF" },
  counter: { position: "absolute", right: 16, bottom: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: "rgba(17,24,39,0.6)" },
  counterT: { color: "#FFFFFF", fontFamily: F.semibold, fontSize: 12 },
  badge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: C.card2 },
  badgeT: { color: C.primary, fontFamily: F.bold, fontSize: 12 },
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 25, lineHeight: 31 },
  h2: { color: C.text, fontFamily: H.bold, fontSize: 18 },
  where: { color: C.muted, fontFamily: F.regular, fontSize: 14, flex: 1 },
  body: { color: C.text, fontFamily: F.regular, fontSize: 15, lineHeight: 22 },
  am: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: C.card2 },
  amT: { color: C.primary, fontFamily: F.medium, fontSize: 13 },
  lbl: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  guestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  stepT: { color: C.text, fontFamily: F.bold, fontSize: 17, minWidth: 20, textAlign: "center" },
  policy: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 14, backgroundColor: C.card2, alignItems: "flex-start" },
  policyT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  room: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card },
  roomT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  roomS: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  roomP: { color: C.primary, fontFamily: H.extrabold, fontSize: 17 },
  phoneRow: { flexDirection: "row", alignItems: "center", height: 48, borderRadius: 12, backgroundColor: C.field, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, gap: 10 },
  cc: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  phoneIn: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 15 },
  bar: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
  totalL: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  totalV: { color: C.text, fontFamily: H.extrabold, fontSize: 21 },
  cur: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1, borderColor: C.border },
}));
