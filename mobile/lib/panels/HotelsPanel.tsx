// Hôtels : barre de recherche (ville, dates, personnes), barre « Trier et filtrer », puis cartes photo à gauche / infos à droite. Réservation par demande, sans paiement en ligne.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "../api";
import { PickRow } from "../editor/pickers";
import { fromIso, toIso } from "../editor/types";
import { F, H } from "../fonts";
import { FILTER_AMENITIES, addDays, nightsBetween, type HotelCard } from "../hotels";
import { HeartButton } from "../favorites";
import { shortDate } from "../event-cards";
import { useI18n } from "../i18n";
import { Chip } from "../kit";
import { Skeleton } from "../motion";
import { C, R, themed, useTheme } from "../theme";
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
  const [open, setOpen] = useState<"" | "search" | "filter">("");
  const [sort, setSort] = useState<"reco" | "low" | "high" | "stars">("reco");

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

  const shown = hotels ? [...hotels].sort((a, b) => {
    if (sort === "stars") return b.stars - a.stars;
    if (sort === "reco") return 0;
    const pa = a.fromUsdCents ?? Number.MAX_SAFE_INTEGER;
    const pb = b.fromUsdCents ?? Number.MAX_SAFE_INTEGER;
    return sort === "low" ? pa - pb : (b.fromUsdCents ?? -1) - (a.fromUsdCents ?? -1);
  }) : null;
  const activeFilters = wanted.length + (sort !== "reco" ? 1 : 0);
  const SORTS: { id: typeof sort; label: string }[] = [
    { id: "reco", label: t("Recommandés") },
    { id: "low", label: t("Prix croissant") },
    { id: "high", label: t("Prix décroissant") },
    { id: "stars", label: t("Plus d'étoiles") },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => setOpen(open === "search" ? "" : "search")} style={s.bar} accessibilityRole="button" accessibilityLabel={t("Modifier la recherche")}>
        <Ionicons name="search" size={22} color={C.primary} />
        <View style={{ flex: 1 }}>
          <Text style={s.barT} numberOfLines={1}>{city || t("Toutes les villes")}</Text>
          <Text style={s.barS} numberOfLines={1}>{shortDate(checkIn)} – {shortDate(checkOut)} • {guests} {guests > 1 ? t("personnes") : t("personne")}</Text>
        </View>
        <Ionicons name={open === "search" ? "chevron-up" : "chevron-down"} size={20} color={C.muted} />
      </Pressable>

      {open === "search" && (
        <View style={s.form}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label={t("Toutes les villes")} selected={city === ""} onPress={() => setCity("")} />
            {cities.map((c) => <Chip key={c} label={c} selected={city === c} onPress={() => setCity(c)} />)}
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <PickRow label={t("Arrivée")} value={checkIn} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(today)} onChange={pickIn} />
            <PickRow label={t("Départ")} value={checkOut} placeholder={t("Choisir")} mode="date" icon="calendar-outline" min={fromIso(addDays(checkIn, 1))} onChange={pickOut} />
          </View>
          <View style={s.guestRow}>
            <Text style={s.lbl}>{t("Personnes")}</Text>
            <View style={s.stepper}>
              <Pressable onPress={() => setGuests((v) => Math.max(1, v - 1))} disabled={guests <= 1} hitSlop={6} style={[s.stepBtn, guests <= 1 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Retirer une personne")}><Ionicons name="remove" size={20} color={C.primary} /></Pressable>
              <Text style={s.stepT}>{guests}</Text>
              <Pressable onPress={() => setGuests((v) => Math.min(10, v + 1))} disabled={guests >= 10} hitSlop={6} style={[s.stepBtn, guests >= 10 && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel={t("Ajouter une personne")}><Ionicons name="add" size={20} color={C.primary} /></Pressable>
            </View>
          </View>
        </View>
      )}

      <Pressable onPress={() => setOpen(open === "filter" ? "" : "filter")} style={s.sortBar} accessibilityRole="button" accessibilityLabel={t("Trier et filtrer")}>
        <Ionicons name="swap-vertical" size={20} color={C.primary} />
        <Text style={s.sortT}>{t("Trier et filtrer")}</Text>
        {activeFilters > 0 && <View style={s.count}><Text style={s.countT}>{activeFilters}</Text></View>}
        <View style={{ flex: 1 }} />
        <Ionicons name={open === "filter" ? "chevron-up" : "chevron-down"} size={20} color={C.muted} />
      </Pressable>

      {open === "filter" && (
        <View style={s.form}>
          <Text style={s.lbl}>{t("Trier par")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {SORTS.map((x) => <Chip key={x.id} label={x.label} selected={sort === x.id} onPress={() => setSort(x.id)} />)}
          </ScrollView>
          <Text style={s.lbl}>{t("Équipements")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {FILTER_AMENITIES.map((a) => <Chip key={a} label={t(a)} selected={wanted.includes(a)} onPress={() => toggle(a)} />)}
          </ScrollView>
        </View>
      )}

      {!!error && <Text style={{ color: C.bad, fontFamily: F.medium, fontSize: 14 }}>{error}</Text>}
      {!shown && !error && (
        <View style={{ gap: 12 }} accessibilityLabel={t("Chargement")}>
          <Skeleton width="100%" height={170} radius={20} />
          <Skeleton width="100%" height={170} radius={20} />
        </View>
      )}
      {shown && (
        <>
          <View style={s.resHead}>
            <Text style={s.resT}>{t("Hôtels")}</Text>
            <Text style={s.resN}>{shown.length} {shown.length > 1 ? t("résultats") : t("résultat")}</Text>
          </View>
          {shown.length === 0 && (
            <View style={s.empty}>
              <Ionicons name="bed-outline" size={34} color={C.muted} />
              <Text style={s.emptyT}>{t("Aucun hôtel trouvé")}</Text>
              <Text style={s.emptyS}>{t("Essayez une autre ville ou retirez un filtre.")}</Text>
            </View>
          )}
          {shown.map((h) => (
            <Pressable key={h.id} onPress={() => router.push({ pathname: "/hotel/[id]", params: { id: h.id, checkIn, checkOut, guests: String(guests) } })} style={s.card} accessibilityRole="button" accessibilityLabel={`${h.name} ${h.city}`}>
              <View style={s.photoWrap}>
                {h.photo ? <Image source={{ uri: h.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : (
                  <View style={[StyleSheet.absoluteFill, s.noPhoto]}><Ionicons name="bed" size={40} color="rgba(255,255,255,0.4)" /></View>
                )}
                <HeartButton item={{ kind: "hotel", id: h.id, data: h }} size={32} style={{ position: "absolute", top: 8, left: 8 }} />
                {h.photos > 1 && <View style={s.photoCount}><Ionicons name="images-outline" size={12} color="#FFFFFF" /><Text style={s.photoCountT}>{h.photos}</Text></View>}
              </View>
              <View style={s.info}>
                <Text style={s.name} numberOfLines={2}>{h.name}</Text>
                <View style={s.starsRow}>
                  {Array.from({ length: Math.min(5, h.stars) }).map((_, i) => <Ionicons key={i} name="star" size={13} color={C.primary} />)}
                  <Ionicons name="shield-checkmark" size={14} color={C.primary} style={{ marginLeft: h.stars > 0 ? 6 : 0 }} />
                  <Text style={s.verified}>{t("Vérifié")}</Text>
                </View>
                <View style={s.starsRow}>
                  <Ionicons name="location-outline" size={13} color={C.muted} />
                  <Text style={s.where} numberOfLines={1}>{[h.address, h.city].filter(Boolean).join(", ")}</Text>
                </View>
                <View style={{ flex: 1 }} />
                {h.fromUsdCents != null ? (
                  <>
                    <Text style={s.price}>{price(h.fromUsdCents)}<Text style={s.per}> / {t("nuit")}</Text></Text>
                    {nights > 0 && <Text style={s.total} numberOfLines={1}>{t("Total estimé")} {price(h.fromUsdCents * nights)} • {nights} {nights > 1 ? t("nuits") : t("nuit")}</Text>}
                  </>
                ) : <Text style={s.per}>{t("Prix sur demande")}</Text>}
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
  bar: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.card, borderWidth: 1.5, borderColor: C.primary, backgroundColor: C.card },
  barT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  barS: { color: C.muted, fontFamily: F.regular, fontSize: 13, marginTop: 1 },
  sortBar: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, paddingHorizontal: 16, borderRadius: R.card, backgroundColor: C.card2 },
  sortT: { color: C.text, fontFamily: F.semibold, fontSize: 14 },
  count: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  countT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 12 },
  form: { gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  lbl: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  guestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepper: { flexDirection: "row", alignItems: "center", gap: 14 },
  stepBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  stepT: { color: C.text, fontFamily: F.bold, fontSize: 17, minWidth: 20, textAlign: "center" },
  resHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 2 },
  resT: { color: C.text, fontFamily: H.bold, fontSize: 20 },
  resN: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  empty: { alignItems: "center", gap: 6, padding: 28, borderRadius: 20, backgroundColor: C.card },
  emptyT: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  emptyS: { color: C.muted, fontFamily: F.regular, fontSize: 13, textAlign: "center" },
  card: { flexDirection: "row", gap: 12, padding: 10, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  photoWrap: { width: 124, minHeight: 158, borderRadius: 14, overflow: "hidden", backgroundColor: C.primary },
  noPhoto: { alignItems: "center", justifyContent: "center", backgroundColor: C.primary },
  photoCount: { position: "absolute", left: 8, bottom: 8, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: "rgba(17,24,39,0.6)" },
  photoCountT: { color: "#FFFFFF", fontFamily: F.semibold, fontSize: 11 },
  info: { flex: 1, paddingVertical: 4, paddingRight: 4, gap: 4 },
  name: { color: C.text, fontFamily: H.bold, fontSize: 16, lineHeight: 21 },
  starsRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  verified: { color: C.primary, fontFamily: F.semibold, fontSize: 12, marginLeft: 3 },
  where: { color: C.muted, fontFamily: F.regular, fontSize: 12, flexShrink: 1, marginLeft: 3 },
  price: { color: C.primary, fontFamily: H.extrabold, fontSize: 18 },
  per: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  total: { color: C.text, fontFamily: F.medium, fontSize: 12 },
  note: { color: C.muted, fontFamily: F.regular, fontSize: 12, textAlign: "center", paddingHorizontal: 12 },
}));
