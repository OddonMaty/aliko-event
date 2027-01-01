// Fiche d'un événement (maquette « fiche_v_nement_aliko_event_2 ») : affiche, infos, à propos, choix des billets, total et achat.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, API_URL, ApiError } from "../../lib/api";
import { useMe } from "../../lib/data";
import { HeartButton } from "../../lib/favorites";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { addDays } from "../../lib/hotels";
import { Details, detailRows } from "../../lib/event-kinds";
import { Button, Field } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { CITIES } from "../../lib/transport";
import { toIso } from "../../lib/editor/types";
import { dateLocale } from "../../lib/locale";
import { requireAccount } from "../../lib/session";

interface EventData {
  event: { id: string; slug: string; title: string; description: string; kind: string; venue: string; city: string; startsAt: string; coverUrl: string | null; nominative: boolean; status: string; ended: boolean; details?: Details };
  types: { id: string; name: string; priceUsdCents: number; left: number }[];
  rate: number;
  maxPerOrder: number;
  payment: "saspay" | "test" | "none";
}

const KIND: Record<string, string> = { concert: "Concert", soiree: "Soirée", festival: "Festival", conference: "Conférence", formation: "Formation", humour: "Humour et théâtre", sport: "Sport" };
const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lubumbashi" });
const hour = (iso: string) => new Date(iso).toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });
const usd = (c: number) => { const v = c / 100; return c === 0 ? "Gratuit" : `$${Number.isInteger(v) ? v : v.toFixed(2)}`; };
/** Même arrondi que le serveur : CDF à la centaine supérieure. */
const cdf = (usdCents: number, rate: number) => Math.ceil(((usdCents / 100) * rate) / 100) * 100;
const fc = (n: number) => `${n.toLocaleString(dateLocale())} FC`;

/** Dates proposées pour un voyage vers l'événement : arrivée la veille (au plus tôt demain), départ le lendemain. */
function packDates(startsAt: string) {
  const day = toIso(new Date(startsAt));
  const tomorrow = addDays(toIso(new Date()), 1);
  const eve = addDays(day, -1);
  const checkIn = eve > tomorrow ? eve : tomorrow;
  const after = addDays(day, 1);
  return { travel: checkIn, checkIn, checkOut: after > checkIn ? after : addDays(checkIn, 1) };
}

export default function Evenement() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const me = useMe();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<EventData | null>(null);
  const [error, setError] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [holders, setHolders] = useState<string[]>([]);
  const [currency, setCurrency] = useState<"USD" | "CDF">("USD");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setD(await api<EventData>(`/api/v1/events/${id}`));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error"));
    }
  }, [id, tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const count = useMemo(() => Object.values(qty).reduce((a, b) => a + b, 0), [qty]);
  const totalCents = useMemo(() => (d ? d.types.reduce((n, x) => n + x.priceUsdCents * (qty[x.id] ?? 0), 0) : 0), [d, qty]);

  // Billets nominatifs : un champ de nom par billet, le premier prérempli avec le nom du compte.
  useEffect(() => {
    if (!d?.event.nominative) return;
    setHolders((h) => Array.from({ length: count }, (_, i) => h[i] ?? (i === 0 ? me?.name ?? "" : "")));
  }, [count, d?.event.nominative, me?.name]);

  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/explorer"));

  if (!d) {
    return (
      <View style={[s.root, { justifyContent: "center", padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        {error ? (
          <View style={{ gap: 12 }}>
            <Text style={s.err}>{error}</Text>
            <Button label={tr("Réessayer", "Try again")} onPress={load} />
            <Button label={tr("Retour", "Back")} variant="secondary" onPress={back} />
          </View>
        ) : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }

  const ev = d.event;
  const place = [ev.venue, ev.city].filter(Boolean).join(", ");
  const canBuy = !ev.ended && (d.payment !== "none" || totalCents === 0);
  const fmt = (cents: number) => (currency === "USD" ? `$${(cents / 100).toFixed(2)}` : fc(cdf(cents, d.rate)));
  const money = fmt(totalCents);
  // Avant tout choix, la barre du bas annonce le plus petit prix disponible plutôt qu'un total de 0.
  const open = d.types.filter((x) => x.left > 0);
  const minCents = open.length > 0 ? Math.min(...open.map((x) => x.priceUsdCents)) : null;
  const showFrom = count === 0 && minCents !== null && minCents > 0;

  function step(typeId: string, delta: number, left: number) {
    setQty((q) => {
      const cur = q[typeId] ?? 0;
      const total = Object.values(q).reduce((a, b) => a + b, 0);
      const next = Math.max(0, Math.min(cur + delta, left, cur + (d!.maxPerOrder - total)));
      return { ...q, [typeId]: next };
    });
  }

  async function buy() {
    if (!d || count === 0 || busy) return;
    if (!(await requireAccount("Connectez-vous pour acheter vos billets.", `/evenement/${ev.slug ?? ev.id}`))) return;
    if (ev.nominative && (holders.length < count || holders.some((h) => h.trim().length < 2))) {
      Alert.alert(tr("Noms manquants", "Missing names"), tr("Indiquez le nom de chaque personne : les billets sont nominatifs.", "Enter each person's name: tickets are named."));
      return;
    }
    setBusy(true);
    try {
      const items = d.types.filter((x) => (qty[x.id] ?? 0) > 0).map((x) => ({ typeId: x.id, qty: qty[x.id]! }));
      const r = await api<{ orderId: string; free: boolean; redirectUrl?: string }>(`/api/events/${ev.id}/buy`, {
        method: "POST",
        body: { items, holders: ev.nominative ? holders.map((h) => h.trim()) : [], currency },
      });
      if (r.redirectUrl) {
        router.push({ pathname: "/paiement", params: { kind: "tickets", orderId: r.orderId, eventId: ev.slug, url: r.redirectUrl } });
      } else if (r.free) {
        router.push({ pathname: "/paiement", params: { kind: "tickets", orderId: r.orderId, eventId: ev.slug } });
      } else {
        // Mode test : paiement simulé, sans argent réel.
        Alert.alert(tr("Paiement de test", "Test payment"), tr("Aucun argent réel n'est échangé. Simuler un paiement réussi ?", "No real money is exchanged. Simulate a successful payment?"), [
          { text: tr("Échec", "Fail"), style: "destructive", onPress: () => api("/api/ticket-payment", { method: "POST", body: { orderId: r.orderId, outcome: "failure" } }).finally(load) },
          { text: tr("Réussi", "Success"), onPress: async () => {
            try {
              await api("/api/ticket-payment", { method: "POST", body: { orderId: r.orderId, outcome: "success" } });
              router.push({ pathname: "/paiement", params: { kind: "tickets", orderId: r.orderId, eventId: ev.slug } });
            } catch (e) { Alert.alert(tr("Erreur", "Error"), e instanceof Error ? e.message : ""); }
          } },
        ]);
      }
    } catch (e) {
      Alert.alert(tr("Achat impossible", "Could not buy"), e instanceof ApiError || e instanceof Error ? e.message : "Erreur");
      load();
    } finally {
      setBusy(false);
    }
  }

  const share = () => Share.share({ message: `${ev.title}\n${API_URL}/evenements/${ev.slug}` }).catch(() => {});
  const openMap = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`).catch(() => {});

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <View style={s.hero}>
          {ev.coverUrl ? <Image source={{ uri: ev.coverUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}><Ionicons name="ticket-outline" size={56} color={C.primary} /></View>}
          <View style={[s.heroBtns, { top: insets.top + 8 }]}>
            <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.round}><Ionicons name="arrow-back" size={22} color={C.text} /></Pressable>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <HeartButton item={{ kind: "event", id: ev.id, data: { id: ev.id, slug: ev.slug, kind: ev.kind, title: ev.title, subtitle: "", date: ev.startsAt, place: [ev.venue, ev.city].filter(Boolean).join(", "), priceCents: minCents ?? 0, cover: ev.coverUrl } }} size={44} />
              <Pressable onPress={share} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Partager", "Share")} style={s.round}><Ionicons name="share-social-outline" size={22} color={C.text} /></Pressable>
            </View>
          </View>
        </View>

        <View style={s.sheet}>
          <View style={s.metaRow}>
            <Text style={s.kind}>{KIND[ev.kind] ?? ev.kind}</Text>
            <View style={s.date}>
              <Ionicons name="calendar-outline" size={16} color={C.muted} />
              <Text style={s.dateT} numberOfLines={1}>{day(ev.startsAt)}</Text>
            </View>
          </View>
          <Text style={s.title}>{ev.title}</Text>
          <Text style={s.time}>{hour(ev.startsAt)}</Text>
          {!!place && (
            <View style={s.placeRow}>
              <Ionicons name="location" size={22} color={C.primary} />
              <Text style={s.place} numberOfLines={2}>{place}</Text>
              <Pressable onPress={openMap} hitSlop={8} accessibilityRole="link" style={s.mapLink}>
                <Ionicons name="map-outline" size={16} color={C.primary} />
                <Text style={s.mapT}>{tr("Voir sur la carte", "See on map")}</Text>
              </Pressable>
            </View>
          )}

          {!!ev.description && (
            <View style={{ gap: 8 }}>
              <Text style={s.h2}>{tr("À propos de l'événement", "About the event")}</Text>
              <Text style={s.body}>{ev.description}</Text>
            </View>
          )}

          {detailRows(ev.kind, ev.details, tr, (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })).length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={s.h2}>{tr("Informations pratiques", "Practical information")}</Text>
              <View style={s.infoBox}>
                {detailRows(ev.kind, ev.details, tr, (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })).map((r, i) => (
                  <View key={r.label} style={[s.infoRow, i > 0 && s.infoSep]}>
                    <Text style={s.infoL}>{r.label}</Text>
                    <Text style={s.infoV}>{r.value}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {!ev.ended && !!ev.city && (
            <View style={s.pack}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={s.packIcon}><Ionicons name="trail-sign-outline" size={22} color={C.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.packT}>{tr("Vous venez d'une autre ville ?", "Coming from another city?")}</Text>
                  <Text style={s.packS}>{tr(`Trouvez votre trajet et votre hôtel pour ${ev.city}, avec le même compte.`, `Find your trip and your hotel for ${ev.city}, with the same account.`)}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {CITIES.some((c) => c.toLowerCase() === ev.city.trim().toLowerCase()) && (
                  <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "travel", city: ev.city.trim(), date: packDates(ev.startsAt).travel } })} style={s.packBtn} accessibilityRole="button">
                    <Ionicons name="boat-outline" size={18} color={C.primary} /><Text style={s.packBtnT}>{tr("Trajets", "Trips")}</Text>
                  </Pressable>
                )}
                <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "hotels", city: ev.city.trim(), date: packDates(ev.startsAt).checkIn, out: packDates(ev.startsAt).checkOut } })} style={s.packBtn} accessibilityRole="button">
                  <Ionicons name="bed-outline" size={18} color={C.primary} /><Text style={s.packBtnT}>{tr("Hôtels", "Hotels")}</Text>
                </Pressable>
              </View>
            </View>
          )}

          <View style={{ gap: 10 }}>
            <Text style={s.h2}>{tr("Choisir vos billets", "Choose your tickets")}</Text>
            {ev.ended && <Text style={s.note}>{tr("Cet événement est terminé.", "This event is over.")}</Text>}
            {d.types.map((x) => {
              const n = qty[x.id] ?? 0;
              const out = x.left === 0;
              return (
                <View key={x.id} style={[s.ticket, n > 0 && { borderColor: C.primary }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.tName}>{x.name}</Text>
                    <Text style={s.tSub}>{out ? tr("Épuisé", "Sold out") : x.left <= 10 ? tr(`Plus que ${x.left} place${x.left > 1 ? "s" : ""}`, `Only ${x.left} left`) : tr("Disponible", "Available")}</Text>
                  </View>
                  <Text style={s.tPrice}>{usd(x.priceUsdCents)}</Text>
                  <View style={s.stepper}>
                    <Pressable onPress={() => step(x.id, -1, x.left)} disabled={n === 0} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr("Retirer un billet", "Remove a ticket")} style={[s.stepBtn, n === 0 && { opacity: 0.35 }]}><Ionicons name="remove" size={20} color={C.primary} /></Pressable>
                    <Text style={s.qty}>{n}</Text>
                    <Pressable onPress={() => step(x.id, 1, x.left)} disabled={out || ev.ended || count >= d.maxPerOrder} hitSlop={6} accessibilityRole="button" accessibilityLabel={tr("Ajouter un billet", "Add a ticket")} style={[s.stepBtn, (out || ev.ended || count >= d.maxPerOrder) && { opacity: 0.35 }]}><Ionicons name="add" size={20} color={C.primary} /></Pressable>
                  </View>
                </View>
              );
            })}
            {d.types.length === 0 && <Text style={s.note}>{tr("Aucun billet en vente pour le moment.", "No tickets on sale yet.")}</Text>}
          </View>

          {!ev.ended && d.types.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={s.h2}>{tr("Votre billet", "Your ticket")}</Text>
              <View style={s.infoBox}>
                {([
                  ["phone-portrait-outline", tr("Dans Mes Pass dès l'achat", "In My Passes right after purchase"), tr("Retrouvez votre billet dans l'onglet Mes Pass.", "Find your ticket in the My Passes tab.")],
                  ["qr-code-outline", tr("Le QR code donne accès", "The QR code grants entry"), tr("Présentez-le à l'entrée de l'événement.", "Show it at the event entrance.")],
                ] as const).map(([icon, title, sub], i) => (
                  <View key={title} style={[s.yt, i > 0 && s.infoSep]}>
                    <View style={s.ytIcon}><Ionicons name={icon} size={20} color={C.primary} /></View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={s.infoV}>{title}</Text>
                      <Text style={s.note}>{sub}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {ev.nominative && count > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={s.h2}>{tr("Noms des titulaires", "Ticket holders")}</Text>
              {Array.from({ length: count }, (_, i) => (
                <Field
                  key={i}
                  label={tr(`Billet ${i + 1}`, `Ticket ${i + 1}`)}
                  value={holders[i] ?? ""}
                  onChangeText={(v) => setHolders((h) => { const c = [...h]; c[i] = v; return c; })}
                  autoCapitalize="words"
                  placeholder={tr("Prénom et nom", "Full name")}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={s.totalRow}>
          <Text style={s.totalL}>{showFrom ? tr("À partir de", "From") : tr("Total à payer", "Total to pay")}</Text>
          <Text style={s.totalV}>{showFrom ? fmt(minCents!) : money}</Text>
        </View>
        <View style={s.payRow}>
          <Text style={s.payL}>{tr("Paiement :", "Payment:")}</Text>
          {["M-Pesa", "Airtel", "Orange", "Visa/MC"].map((m) => <Text key={m} style={s.payChip}>{m}</Text>)}
          <View style={{ flex: 1 }} />
          {(["USD", "CDF"] as const).map((c) => (
            <Pressable key={c} onPress={() => setCurrency(c)} accessibilityRole="button" accessibilityState={{ selected: currency === c }} style={[s.cur, currency === c && { backgroundColor: C.primary, borderColor: C.primary }]}>
              <Text style={{ color: currency === c ? C.onPrimary : C.text, fontFamily: F.bold, fontSize: 12 }}>{c}</Text>
            </Pressable>
          ))}
        </View>
        {d.payment === "none" && totalCents > 0 && <Text style={s.note}>{tr("Le paiement des billets sera bientôt disponible.", "Ticket payment will be available soon.")}</Text>}
        <Button
          label={count > 1 ? tr(`Acheter ${count} billets`, `Buy ${count} tickets`) : tr("Acheter le billet", "Buy the ticket")}
          icon={<Ionicons name="ticket-outline" size={22} color={C.onPrimary} />}
          onPress={buy}
          disabled={count === 0 || !canBuy}
          busy={busy}
        />
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  hero: { height: 300, backgroundColor: C.card2 },
  heroBtns: { position: "absolute", left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" },
  sheet: { marginTop: -28, backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 16 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  kind: { color: C.primary, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 14, paddingHorizontal: 14, paddingVertical: 6, borderRadius: R.pill, overflow: "hidden" },
  date: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  dateT: { color: C.text, fontFamily: F.medium, fontSize: 13, flexShrink: 1 },
  title: { color: C.text, fontFamily: H.extrabold, fontSize: 26, lineHeight: 33 },
  time: { color: C.muted, fontFamily: F.medium, fontSize: 15, marginTop: -10 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  place: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 15 },
  mapLink: { flexDirection: "row", alignItems: "center", gap: 4 },
  mapT: { color: C.primary, fontFamily: F.semibold, fontSize: 13 },
  h2: { color: C.text, fontFamily: H.bold, fontSize: 18 },
  pack: { gap: 14, padding: 16, borderRadius: 20, backgroundColor: C.card2 },
  packIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  packT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  packS: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18, marginTop: 2 },
  packBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 14, backgroundColor: C.card },
  packBtnT: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  body: { color: C.text, fontFamily: F.regular, fontSize: 15, lineHeight: 23 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  infoBox: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14 },
  infoRow: { paddingVertical: 11, gap: 2 },
  yt: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  ytIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  infoSep: { borderTopWidth: 1, borderTopColor: C.border },
  infoL: { color: C.muted, fontFamily: F.medium, fontSize: 12 },
  infoV: { color: C.text, fontFamily: F.semibold, fontSize: 14, lineHeight: 20 },
  ticket: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.card, borderRadius: 18, borderWidth: 1.5, borderColor: C.border, padding: 14 },
  tName: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  tSub: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  tPrice: { color: C.primary, fontFamily: H.bold, fontSize: 17 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.primary, alignItems: "center", justifyContent: "center" },
  qty: { minWidth: 22, textAlign: "center", color: C.text, fontFamily: F.bold, fontSize: 16 },
  bar: { backgroundColor: C.card, paddingHorizontal: 20, paddingTop: 12, gap: 10, borderTopWidth: 1, borderTopColor: C.border, shadowColor: "#111827", shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 8 },
  totalRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  totalL: { color: C.muted, fontFamily: F.regular, fontSize: 15 },
  totalV: { color: C.primary, fontFamily: H.extrabold, fontSize: 28 },
  payRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  payL: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  payChip: { color: C.muted, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: "hidden" },
  cur: { minWidth: 44, height: 30, borderRadius: 15, borderWidth: 1, borderColor: C.field, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
}));
