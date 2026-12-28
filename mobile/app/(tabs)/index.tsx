import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, API_URL, CatalogEvent, MyTicket, usd } from "../../lib/api";
import { openEvent } from "../../lib/actions";
import { Avatar } from "../../lib/chrome";
import { useCatalog, useInvitations, useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { HotelCard } from "../../lib/hotels";
import { useI18n } from "../../lib/i18n";
import { AppText } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const KIND_ICON: Record<string, IconName> = {
  concert: "musical-notes-outline", soiree: "wine-outline", festival: "sparkles-outline", conference: "mic-outline",
  formation: "school-outline", humour: "happy-outline", sport: "football-outline", autre: "ticket-outline",
};

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const shortDate = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return m && d ? `${d} ${MONTHS[m - 1]}` : iso;
};

// Accueil (maquette) : bonjour + ville + cloche, recherche, 4 tuiles de services, offre combinée, « À la une ».
export default function Home() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const me = useMe();
  const { catalog, error, reload } = useCatalog();
  const { items: invitations } = useInvitations();
  const [city, setCity] = useState("");
  const [picking, setPicking] = useState(false);
  const first = me?.name?.split(" ")[0];
  const [hotels, setHotels] = useState<HotelCard[]>([]);
  const [next, setNext] = useState<MyTicket | null>(null);
  useEffect(() => {
    api<{ hotels: HotelCard[] }>("/api/v1/hotels").then((r) => setHotels(r.hotels.slice(0, 8))).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!me) return;
    api<{ tickets: MyTicket[] }>("/api/m/tickets")
      .then((r) => {
        const up = r.tickets.filter((k) => k.status === "valid" && Date.parse(k.startsAt) > Date.now()).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
        setNext(up[0] ?? null);
      })
      .catch(() => undefined);
  }, [me]);

  const pending = (invitations ?? []).filter((i) => i.status === "awaiting_payment" || i.status === "draft").length;
  const cities = Array.from(new Set((catalog?.events ?? []).map((e) => e.place).filter(Boolean)));
  const events = (catalog?.events ?? []).filter((e) => !city || e.place === city);

  const tiles: { icon: IconName; title: string; sub: string; go: () => void }[] = [
    { icon: "mail-outline", title: t("Invitations"), sub: pending ? `${pending} ${t("en attente")}` : t("Créer et partager"), go: () => router.navigate("/mes-invitations") },
    { icon: "calendar-outline", title: t("Événements"), sub: t("Découvrir l'agenda"), go: () => router.push({ pathname: "/explorer", params: { section: "events" } }) },
    { icon: "bed-outline", title: t("Hôtels"), sub: t("Séjours confort"), go: () => router.push({ pathname: "/explorer", params: { section: "hotels" } }) },
    { icon: "boat-outline", title: t("Transport"), sub: t("Bateau & Route"), go: () => router.push({ pathname: "/explorer", params: { section: "travel" } }) },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.push("/(tabs)/profil")} accessibilityRole="button" accessibilityLabel={t("Profil")}>
          <Avatar name={me?.name} size={48} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <AppText variant="small" muted>{t("Bonjour,")}</AppText>
          <Text style={s.name} numberOfLines={1}>{first ?? "Aliko Event"}</Text>
        </View>
        <Pressable onPress={() => setPicking(true)} style={s.city} accessibilityRole="button" accessibilityLabel={t("Choisir la ville")}>
          <Ionicons name="location-outline" size={16} color={C.text} />
          <Text style={s.cityT} numberOfLines={1}>{city || t("Toutes les villes")}</Text>
          <Ionicons name="caret-down" size={12} color={C.text} />
        </Pressable>
        <Pressable onPress={() => Alert.alert(t("Notifications"), t("Vous n'avez aucune notification pour le moment."))} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Notifications")} style={s.bell}>
          <Ionicons name="notifications-outline" size={24} color={C.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 20 }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "events" } })} style={s.search} accessibilityRole="search">
          <Ionicons name="search" size={22} color={C.muted} />
          <Text style={s.searchT} numberOfLines={1}>{t("Rechercher un événement, un hôtel ou un trajet")}</Text>
        </Pressable>

        {next && (
          <Pressable onPress={() => router.navigate("/(tabs)/mes-pass")} style={s.next} accessibilityRole="button" accessibilityLabel={t("Mon prochain pass")}>
            <View style={s.nextIcon}><Ionicons name="qr-code-outline" size={24} color="#FFFFFF" /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.nextTag}>{t("Mon prochain pass")}</Text>
              <Text style={s.nextT} numberOfLines={1}>{next.title}</Text>
              <Text style={s.nextS} numberOfLines={1}>{shortDate(next.startsAt)} • {next.city || next.venue}</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={C.primary} />
          </Pressable>
        )}

        <View style={s.grid}>
          {tiles.map((x) => (
            <Pressable key={x.title} onPress={x.go} style={s.tile} accessibilityRole="button" accessibilityLabel={`${x.title}, ${x.sub}`}>
              <View style={s.tileIcon}><Ionicons name={x.icon} size={26} color={C.primary} /></View>
              <View style={{ gap: 2 }}>
                <Text style={s.tileT} numberOfLines={1}>{x.title}</Text>
                <Text style={s.tileS} numberOfLines={2}>{x.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <View style={s.offer}>
          <View style={s.offerGlow} />
          <View style={s.offerTag}>
            <Ionicons name="pricetag-outline" size={14} color="#B6E8D2" />
            <Text style={s.offerTagT}>{t("Offre combinée")}</Text>
          </View>
          <Text style={s.offerT}>{t("Vous allez à un événement ? Réservez bateau + hôtel")}</Text>
          <Text style={s.offerS}>{t("Trajet et hôtel au même endroit, avec un seul compte.")}</Text>
          <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "travel" } })} style={s.offerBtn} accessibilityRole="button">
            <Text style={s.offerBtnT}>{t("Explorer le pack")}</Text>
          </Pressable>
        </View>

        <View style={{ gap: 12 }}>
          <View style={s.head}>
            <Text style={s.h2} numberOfLines={1}>{city ? `${t("À la une à")} ${city}` : t("À la une")}</Text>
            <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "events" } })} hitSlop={8}>
              <Text style={s.more}>{t("Voir tout")}</Text>
            </Pressable>
          </View>
          {!catalog && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 12 }} />}
          {!!error && !catalog && (
            <Pressable onPress={reload} style={{ padding: 16, alignItems: "center", gap: 6 }}>
              <AppText color={C.bad}>{error}</AppText>
              <AppText color={C.primary}>{t("Réessayer")}</AppText>
            </Pressable>
          )}
          {catalog && events.length === 0 && <AppText variant="small" muted>{t("Aucun événement pour cette ville pour le moment.")}</AppText>}
          {catalog && events.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {events.map((e) => <EventCard key={e.id} event={e} cta={t("Réserver")} from={t("dès")} />)}
            </ScrollView>
          )}
        </View>

        {catalog && catalog.eventKinds.length > 0 && (
          <View style={{ gap: 12 }}>
            <Text style={s.h2}>{t("Que voulez-vous faire ?")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {catalog.eventKinds.map((k) => (
                <Pressable key={k.id} onPress={() => router.push({ pathname: "/explorer", params: { section: "events", kind: k.id } })} style={s.kind} accessibilityRole="button" accessibilityLabel={k.label}>
                  <View style={s.kindIcon}><Ionicons name={KIND_ICON[k.id] ?? "ticket-outline"} size={24} color={C.primary} /></View>
                  <Text style={s.kindT} numberOfLines={1}>{k.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {catalog && catalog.categories.length > 0 && (
          <View style={{ gap: 12 }}>
            <View style={s.head}>
              <Text style={s.h2} numberOfLines={1}>{t("Invitations numériques")}</Text>
              <Pressable onPress={() => router.push("/modeles")} hitSlop={8}><Text style={s.more}>{t("Voir les modèles")}</Text></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {catalog.categories.map((c) => <CategoryCard key={c.id} cat={c} from={t("dès")} />)}
            </ScrollView>
          </View>
        )}

        {hotels.length > 0 && (
          <View style={{ gap: 12 }}>
            <View style={s.head}>
              <Text style={s.h2} numberOfLines={1}>{t("Hôtels à découvrir")}</Text>
              <Pressable onPress={() => router.push({ pathname: "/explorer", params: { section: "hotels" } })} hitSlop={8}><Text style={s.more}>{t("Voir tout")}</Text></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {hotels.map((h) => <HotelMini key={h.id} h={h} night={t("nuit")} from={t("dès")} />)}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicking(false)}>
          <View style={s.sheet}>
            <Text style={s.sheetT}>{t("Choisir la ville")}</Text>
            {["", ...cities].map((c) => (
              <Pressable key={c || "all"} onPress={() => { setCity(c); setPicking(false); }} style={s.sheetRow} accessibilityRole="button">
                <Text style={[s.sheetRowT, c === city && { color: C.primary, fontFamily: F.bold }]}>{c || t("Toutes les villes")}</Text>
                {c === city && <Ionicons name="checkmark" size={20} color={C.primary} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function EventCard({ event, cta, from }: { event: CatalogEvent; cta: string; from: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <Pressable onPress={() => openEvent(event)} style={s.card} accessibilityRole="button" accessibilityLabel={event.title}>
      <View style={s.cover}>
        {!failed && <Image source={{ uri: event.cover ?? `${API_URL}/api/m/poster/${event.id}` }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />}
        {event.priceCents > 0 && <View style={s.price}><Text style={s.priceT}>{from} {usd(event.priceCents)}</Text></View>}
      </View>
      <View style={{ padding: 14, gap: 4 }}>
        <Text style={s.when} numberOfLines={1}>{shortDate(event.date)} • {event.place}</Text>
        <Text style={s.title} numberOfLines={1}>{event.title}</Text>
        <View style={s.cta}><Text style={s.ctaT}>{cta}</Text></View>
      </View>
    </Pressable>
  );
}

function CategoryCard({ cat, from }: { cat: { id: string; label: string; photo: string; prices: { essentiel: number } }; from: string }) {
  const [failed, setFailed] = useState(false);
  const uri = cat.photo.startsWith("http") ? cat.photo : `${API_URL}${cat.photo}`;
  return (
    <Pressable onPress={() => router.push("/modeles")} style={s.cat} accessibilityRole="button" accessibilityLabel={cat.label}>
      {!failed && !!cat.photo && <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />}
      <View style={s.catShade} />
      <Text style={s.catT} numberOfLines={1}>{cat.label}</Text>
      <Text style={s.catS}>{from} {usd(cat.prices.essentiel)}</Text>
    </Pressable>
  );
}

function HotelMini({ h, night, from }: { h: HotelCard; night: string; from: string }) {
  return (
    <Pressable onPress={() => router.push({ pathname: "/hotel/[id]", params: { id: h.id } })} style={s.hotel} accessibilityRole="button" accessibilityLabel={h.name}>
      <View style={s.hotelPhoto}>
        {h.photo ? <Image source={{ uri: h.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Ionicons name="bed-outline" size={34} color={C.primary} />}
        {h.stars > 0 && <View style={s.stars}><Ionicons name="star" size={12} color={C.primary} /><Text style={s.starsT}>{h.stars}</Text></View>}
      </View>
      <View style={{ padding: 12, gap: 2 }}>
        <Text style={s.title} numberOfLines={1}>{h.name}</Text>
        <Text style={s.hotelCity} numberOfLines={1}>{h.city}</Text>
        {h.fromUsdCents != null && <Text style={s.hotelPrice}>{from} {usd(h.fromUsdCents)} / {night}</Text>}
      </View>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  name: { color: C.primary, fontFamily: H.extrabold, fontSize: 22, lineHeight: 26 },
  city: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: 150, height: 38, paddingHorizontal: 12, borderRadius: 19, backgroundColor: C.card2 },
  cityT: { color: C.text, fontFamily: F.medium, fontSize: 13, flexShrink: 1 },
  bell: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: 12, height: 52, paddingHorizontal: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  searchT: { flex: 1, color: C.muted, fontFamily: F.regular, fontSize: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: { width: "48%", flexGrow: 1, minHeight: 150, justifyContent: "space-between", padding: 16, borderRadius: 20, backgroundColor: C.card2 },
  tileIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  tileT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  tileS: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  offer: { overflow: "hidden", borderRadius: 24, padding: 20, gap: 10, backgroundColor: C.primary },
  offerGlow: { position: "absolute", right: -60, bottom: -70, width: 220, height: 220, borderRadius: 110, backgroundColor: "rgba(255,255,255,0.08)" },
  offerTag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99, borderWidth: 1, borderColor: "rgba(182,232,210,0.6)", backgroundColor: "rgba(182,232,210,0.18)" },
  offerTagT: { color: "#B6E8D2", fontFamily: F.semibold, fontSize: 13 },
  offerT: { color: "#FFFFFF", fontFamily: H.bold, fontSize: 19, lineHeight: 26 },
  offerS: { color: "#B6E8D2", fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  offerBtn: { alignSelf: "flex-start", height: 46, paddingHorizontal: 22, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", marginTop: 4 },
  offerBtnT: { color: C.primary, fontFamily: F.semibold, fontSize: 15 },
  next: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  nextIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  nextTag: { color: C.primary, fontFamily: F.semibold, fontSize: 12 },
  nextT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  nextS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  kind: { width: 92, alignItems: "center", gap: 8 },
  kindIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  kindT: { color: C.text, fontFamily: F.medium, fontSize: 12, textAlign: "center" },
  cat: { width: 150, height: 190, borderRadius: 20, overflow: "hidden", backgroundColor: C.primary, justifyContent: "flex-end", padding: 12 },
  catShade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.32)" },
  catT: { color: "#FFFFFF", fontFamily: H.bold, fontSize: 17 },
  catS: { color: "#E6F2EE", fontFamily: F.medium, fontSize: 12, marginTop: 2 },
  hotel: { width: 230, borderRadius: 20, backgroundColor: C.card, overflow: "hidden", shadowColor: "#111827", shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  hotelPhoto: { height: 130, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  stars: { position: "absolute", top: 10, right: 10, flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: "#FFFFFF" },
  starsT: { color: C.text, fontFamily: F.bold, fontSize: 12 },
  hotelCity: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  hotelPrice: { color: C.primary, fontFamily: H.bold, fontSize: 14, marginTop: 4 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  h2: { flex: 1, color: C.text, fontFamily: H.bold, fontSize: 18 },
  more: { color: C.primary, fontFamily: F.semibold, fontSize: 14 },
  card: { width: 290, borderRadius: 20, backgroundColor: C.card, overflow: "hidden", shadowColor: "#111827", shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  cover: { height: 170, backgroundColor: C.card2 },
  price: { position: "absolute", top: 12, right: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.95)" },
  priceT: { color: C.primary, fontFamily: H.bold, fontSize: 14 },
  when: { color: C.primary, fontFamily: F.semibold, fontSize: 13 },
  title: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  cta: { height: 46, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", marginTop: 8 },
  ctaT: { color: C.primary, fontFamily: F.semibold, fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, gap: 4 },
  sheetT: { color: C.text, fontFamily: H.bold, fontSize: 18, marginBottom: 8 },
  sheetRow: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sheetRowT: { color: C.text, fontFamily: F.regular, fontSize: 16 },
}));
