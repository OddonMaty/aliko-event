// Hôtels (maquette « h_tels ») : ville, dates, personnes, filtres, puis cartes d'hôtels. Réservation par demande, sans paiement en ligne.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "../api";
import { PickRow } from "../editor/pickers";
import { fromIso, toIso } from "../editor/types";
import { F, H } from "../fonts";
import { FILTER_AMENITIES, addDays, amenityIcon, nightsBetween, type HotelCard } from "../hotels";
import { HeartButton } from "../favorites";
import { useI18n } from "../i18n";
import { Chip } from "../kit";
import { Skeleton } from "../motion";
import { C, themed, useTheme } from "../theme";
import { price } from "../transport";

export function HotelsPanel({ city: cityParam, checkIn: inParam, checkOut: outParam }: { city?: string; checkIn?: string; checkOut?: string } = {}) {
  useTheme();
  const { t } = useI18n();
  const today = toIso(new Date());
  const [city, setCity] = useState(cityParam ?? "");
  const [cities, setCities] = useState<string[]>([]);
  const validIn = inParam && inParam > today ? inParam : addDays(today, 1);
  const [checkIn, setCheckIn] = useState(validIn);
  const [checkOut, setCheckOut] = useState(outParam && outParam > validIn ? outParam : addDays(validIn, 1));
  const [guests, setGuests] = useState(2);
  const [wanted, setWanted] = useState<string[]>([]);
  const [hotels, setHotels] = useState<HotelCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setError("");
    const qs = new URLSearchParams({ city, amenities: wanted.join(",") });
    api<{ hotels: HotelCard[]; cities: string[] }>(`/api/v1/hotels?${qs}`)
      .then((r) => {
        if (!live) return;
        setHotels(r.hotels); setCities(r.cities);
        const same = r.cities.find((c) => c.toLowerCase() === city.toLowerCase());
        if (same && same !== city) setCity(same);
      })
      .catch((e) => { if (live) setError(e instanceof Error ? e.message : t("Erreur réseau")); });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, wanted]);

  const pickIn = (v: string) => { setCheckIn(v); if (v >= checkOut) setCheckOut(addDays(v, 1)); };
  const pickOut = (v: string) => setCheckOut(v > checkIn ? v : addDays(checkIn, 1));
  const nights = nightsBetween(checkIn, checkOut);
  const toggle = (a: string) => setWanted((w) => (w.includes(a) ? w.filter((x) => x !== a) : [...w, a]));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View style={s.form}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <PickRow label={t("Arrivée")} value={checkIn} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(today)} onChange={pickIn} />
          <PickRow label={t("Départ")} value={checkOut} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(addDays(checkIn, 1))} onChange={pickOut} />
        </View>
        <View style={s.guestRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Ionicons name="people-outline" size={18} color={C.muted} /><Text style={s.lbl}>{t("Personnes")}</Text></View>
          <View style={s.stepper}>
            <Pressable onPress={() => setGuests((v) => Math.max(1, v - 1))} disabled={guests <= 1} hitSlop={6} style={[s.stepBtn, guests <= 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Retirer une personne")}><Ionicons name="remove" size={20} color={C.primary} /></Pressable>
            <Text style={s.stepT}>{guests}</Text>
            <Pressable onPress={() => setGuests((v) => Math.min(10, v + 1))} disabled={guests >= 10} hitSlop={6} style={[s.stepBtn, guests >= 10 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Ajouter une personne")}><Ionicons name="add" size={20} color={C.primary} /></Pressable>
          </View>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={t("Toutes les villes")} selected={city === ""} onPress={() => setCity("")} />
        {cities.map((c) => <Chip key={c} label={c} selected={city === c} onPress={() => setCity(c)} />)}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {FILTER_AMENITIES.map((a) => <Chip key={a} label={t(a)} selected={wanted.includes(a)} onPress={() => toggle(a)} />)}
      </ScrollView>

      {!!error && <Text style={{ color: C.bad, fontFamily: F.medium, fontSize: 14 }}>{error}</Text>}
      {!hotels && !error && (
        <View style={{ gap: 14 }} accessibilityLabel={t("Chargement")}>
          <Skeleton width="100%" height={290} radius={24} />
          <Skeleton width="100%" height={290} radius={24} />
        </View>
      )}
      {hotels && (
        <>
          <View style={s.resHead}>
            <Text style={s.resT}>{t("Hôtels")}</Text>
            <Text style={s.resN}>{hotels.length} {hotels.length > 1 ? t("résultats") : t("résultat")}</Text>
          </View>
          {hotels.length === 0 && (
            <View style={s.empty}>
              <Ionicons name="bed-outline" size={34} color={C.muted} />
              <Text style={s.emptyT}>{t("Aucun hôtel trouvé")}</Text>
              <Text style={s.emptyS}>{t("Essayez une autre ville ou retirez un filtre.")}</Text>
            </View>
          )}
          {hotels.map((h) => (
            <Pressable key={h.id} onPress={() => router.push({ pathname: "/hotel/[id]", params: { id: h.id, checkIn, checkOut, guests: String(guests) } })} style={s.card} accessibilityRole="button" accessibilityLabel={`${h.name} ${h.city}`}>
              <View style={s.photoWrap}>
                {h.photo ? <Image source={{ uri: h.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
                  <View style={[StyleSheet.absoluteFill, s.noPhoto]}><Ionicons name="bed" size={54} color="rgba(255,255,255,0.35)" /></View>
                )}
                <View style={s.shade} />
                <View style={s.badge}><Ionicons name="shield-checkmark" size={14} color={C.primary} /><Text style={s.badgeT}>{t("Vérifié")}</Text></View>
                <HeartButton item={{ kind: "hotel", id: h.id, data: h }} size={36} style={{ position: "absolute", top: 9, right: 10 }} />
                {h.photos > 1 && <View style={s.photoCount}><Ionicons name="images-outline" size={13} color="#FFFFFF" /><Text style={s.photoCountT}>{h.photos}</Text></View>}
                {h.stars > 0 && <View style={s.starChip}><Ionicons name="star" size={13} color={C.primary} /><Text style={s.stars}>{h.stars}</Text></View>}
                <View style={s.overlay}>
                  <Text style={s.nameW} numberOfLines={2}>{h.name}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name="location" size={13} color="#E6F2EE" />
                    <Text style={s.whereW} numberOfLines={1}>{[h.address, h.city].filter(Boolean).join(", ")}</Text>
                  </View>
                </View>
              </View>
              <View style={{ padding: 16, gap: 10 }}>
                {h.amenities.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                    {h.amenities.slice(0, 4).map((a) => (
                      <View key={a} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><Ionicons name={amenityIcon(a)} size={15} color={C.muted} /><Text style={s.am}>{t(a)}</Text></View>
                    ))}
                  </View>
                )}
                <View style={s.foot}>
                  <View>
                    {h.fromUsdCents != null ? (
                      <Text style={s.price}>{price(h.fromUsdCents)}<Text style={s.per}> / {t("nuit")}</Text></Text>
                    ) : <Text style={s.per}>{t("Prix sur demande")}</Text>}
                    {h.fromUsdCents != null && nights > 0 && (
                      <Text style={s.total}>{t("Total estimé")} {price(h.fromUsdCents * nights)} • {nights} {nights > 1 ? t("nuits") : t("nuit")}</Text>
                    )}
                    <Text style={s.per}>{t("Sans paiement en ligne")}</Text>
                  </View>
                  <View style={s.cta}><Text style={s.ctaT}>{t("Voir")}</Text></View>
                </View>
              </View>
            </Pressable>
          ))}
          <Text style={s.note}>{t("Aucun paiement en ligne : une fois la demande confirmée, vous réglez directement à l'hôtel.")}</Text>
        </>
      )}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  form: { gap: 14, padding: 16, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  lbl: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  guestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  stepT: { color: C.text, fontFamily: F.bold, fontSize: 17, minWidth: 20, textAlign: "center" },
  resHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 4 },
  resT: { color: C.text, fontFamily: H.bold, fontSize: 20 },
  resN: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  empty: { alignItems: "center", gap: 6, padding: 28, borderRadius: 20, backgroundColor: C.card },
  emptyT: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  emptyS: { color: C.muted, fontFamily: F.regular, fontSize: 13, textAlign: "center" },
  card: { borderRadius: 24, overflow: "hidden", backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  photoWrap: { width: "100%", height: 210, backgroundColor: C.primary, justifyContent: "flex-end" },
  noPhoto: { alignItems: "center", justifyContent: "center", backgroundColor: C.primary },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 110, backgroundColor: "rgba(0,0,0,0.42)" },
  overlay: { padding: 14, gap: 3 },
  nameW: { color: "#FFFFFF", fontFamily: H.bold, fontSize: 19, lineHeight: 24 },
  whereW: { color: "#E6F2EE", fontFamily: F.regular, fontSize: 13, flexShrink: 1 },
  starChip: { position: "absolute", top: 14, right: 56, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: "#FFFFFF" },
  photoCount: { position: "absolute", right: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: "rgba(17,24,39,0.6)" },
  photoCountT: { color: "#FFFFFF", fontFamily: F.semibold, fontSize: 12 },
  badge: { position: "absolute", top: 12, left: 12, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: "#FFFFFF" },
  badgeT: { color: C.primary, fontFamily: F.bold, fontSize: 12 },
  name: { color: C.text, fontFamily: H.bold, fontSize: 18, lineHeight: 23 },
  where: { color: C.muted, fontFamily: F.regular, fontSize: 13, marginTop: 2 },
  stars: { color: C.text, fontFamily: F.bold, fontSize: 14 },
  am: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  total: { color: C.text, fontFamily: F.semibold, fontSize: 13, marginTop: 2 },
  foot: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  price: { color: C.primary, fontFamily: H.extrabold, fontSize: 20 },
  per: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  cta: { backgroundColor: C.primary, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 11 },
  ctaT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 14 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 12, textAlign: "center", paddingHorizontal: 12 },
}));
