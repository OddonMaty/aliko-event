import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps, useEffect, useState } from "react";
import { Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, API_URL, CatalogEvent, MyTicket, usd } from "../../lib/api";
import { openEvent } from "../../lib/actions";
import { Avatar } from "../../lib/chrome";
import { useCatalog, useInvitations, useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { HotelCard } from "../../lib/hotels";
import { useI18n } from "../../lib/i18n";
import { monthShort } from "../../lib/locale";
import { HeartButton } from "../../lib/favorites";
import { AppText } from "../../lib/kit";
import { FadeIn, haptic, Skeleton, Tap } from "../../lib/motion";
import { C, R, themed, useTheme } from "../../lib/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const KIND_ICON: Record<string, IconName> = {
  concert: "musical-notes-outline", soiree: "wine-outline", festival: "sparkles-outline", conference: "mic-outline",
  formation: "school-outline", humour: "happy-outline", sport: "football-outline", autre: "ticket-outline",
};

/** Lignes de transport actuelles (corridor Kalemie – Uvira – Bukavu – Goma). */
const ROUTES: { from: string; to: string; mode: "boat" | "bus" }[] = [
  { from: "Uvira", to: "Kalemie", mode: "boat" },
  { from: "Uvira", to: "Bukavu", mode: "bus" },
  { from: "Bukavu", to: "Goma", mode: "boat" },
  { from: "Bukavu", to: "Goma", mode: "bus" },
];

/** Ce que l'app fait vraiment aujourd'hui (rien qui ne soit pas déjà là). */
// « Comment ça marche » : trois étapes, uniquement ce qui est vrai aujourd'hui.
const STEPS: { icon: IconName; title: string; sub: string }[] = [
  { icon: "search-outline", title: "Choisissez", sub: "Un événement, un hôtel ou un trajet en bateau ou en bus." },
  { icon: "card-outline", title: "Réservez", sub: "Billets et trajets se paient en ligne ; l'hôtel confirme votre demande." },
  { icon: "qr-code-outline", title: "Présentez votre QR code", sub: "Votre billet est dans Mes Pass, même sans réseau." },
];

const WHY: { icon: IconName; title: string; sub: string }[] = [
  { icon: "person-circle-outline", title: "Un seul compte", sub: "Invitations, billets, hôtels et trajets au même endroit." },
  { icon: "shield-checkmark-outline", title: "Hôtels sélectionnés", sub: "Chaque hôtel est ajouté par l'équipe Aliko Event." },
  { icon: "qr-code-outline", title: "Un QR code par billet", sub: "Contrôlé à l'entrée de l'événement ou à l'embarquement." },
  { icon: "language-outline", title: "Trois langues", sub: "Français, English et Kiswahili." },
];

const shortDate = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return m && d ? `${d} ${monthShort(m)}` : iso;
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
  const offerPhoto = hotels.find((h) => !!h.photo)?.photo ?? null;

  const tiles: { icon: IconName; title: string; sub: string; go: () => void }[] = [
    { icon: "mail-outline", title: t("Invitations"), sub: pending ? `${pending} ${t("en attente")}` : t("Créer et partager"), go: () => router.navigate("/mes-invitations") },
    { icon: "calendar-outline", title: t("Événements"), sub: t("Découvrir l'agenda"), go: () => router.push({ pathname: "/explorer", params: { section: "events" } }) },
    { icon: "bed-outline", title: t("Hôtels"), sub: t("Séjours confort"), go: () => router.push({ pathname: "/explorer", params: { section: "hotels" } }) },
    { icon: "boat-outline", title: t("Transport"), sub: t("Bateau & Route"), go: () => router.push({ pathname: "/explorer", params: { section: "travel" } }) },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <Tap onPress={() => router.push("/(tabs)/profil")} accessibilityRole="button" accessibilityLabel={t("Profil")}>
          <Avatar name={me?.name} size={48} />
        </Tap>
        <View style={{ flex: 1 }}>
          <AppText variant="small" muted>{t("Bonjour,")}</AppText>
          <Text style={s.name} numberOfLines={1}>{first ?? "Aliko Event"}</Text>
        </View>
        <Tap onPress={() => setPicking(true)} style={s.city} accessibilityRole="button" accessibilityLabel={t("Choisir la ville")}>
          <Ionicons name="location-outline" size={16} color={C.text} />
          <Text style={s.cityT} numberOfLines={1}>{city || t("Toutes les villes")}</Text>
          <Ionicons name="caret-down" size={12} color={C.text} />
        </Tap>
        <Tap onPress={() => Alert.alert(t("Notifications"), t("Vous n'avez aucune notification pour le moment."))} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Notifications")} style={s.bell}>
          <Ionicons name="notifications-outline" size={24} color={C.text} />
        </Tap>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28, gap: 20 }} showsVerticalScrollIndicator={false}>
        <FadeIn>
        <Tap onPress={() => router.push("/recherche")} style={s.search} accessibilityRole="search">
          <Ionicons name="search" size={22} color={C.muted} />
          <Text style={s.searchT} numberOfLines={1}>{t("Rechercher un événement, un hôtel ou un trajet")}</Text>
        </Tap>
        </FadeIn>

        {next && (
          <FadeIn delay={60}>
          <Tap onPress={() => router.navigate("/(tabs)/mes-pass")} style={s.next} accessibilityRole="button" accessibilityLabel={t("Mon prochain pass")}>
            <View style={s.nextIcon}><Ionicons name="qr-code-outline" size={24} color="#FFFFFF" /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.nextTag}>{t("Mon prochain pass")}</Text>
              <Text style={s.nextT} numberOfLines={1}>{next.title}</Text>
              <Text style={s.nextS} numberOfLines={1}>{shortDate(next.startsAt)} • {next.city || next.venue}</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={C.primary} />
          </Tap>
          </FadeIn>
        )}

        <View style={s.grid}>
          {tiles.map((x, i) => (
            <FadeIn key={x.title} delay={90 + i * 55} style={{ width: "48%", flexGrow: 1 }}>
            <Tap onPress={x.go} style={s.tile} accessibilityRole="button" accessibilityLabel={`${x.title}, ${x.sub}`}>
              <View style={s.tileIcon}><Ionicons name={x.icon} size={26} color={C.primary} /></View>
              <View style={{ gap: 2 }}>
                <Text style={s.tileT} numberOfLines={1}>{x.title}</Text>
                <Text style={s.tileS} numberOfLines={2}>{x.sub}</Text>
              </View>
            </Tap>
            </FadeIn>
          ))}
        </View>

        <FadeIn delay={300}>
        <View style={s.offer}>
          {!!offerPhoto && <Image source={{ uri: offerPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
          {!!offerPhoto && <View style={s.offerVeil} />}
          <View style={s.offerGlow} />
          <View style={s.offerTag}>
            <Ionicons name="pricetag-outline" size={14} color="#B6E8D2" />
            <Text style={s.offerTagT}>{t("Offre combinée")}</Text>
          </View>
          <Text style={s.offerT}>{t("Vous allez à un événement ? Réservez bateau + hôtel")}</Text>
          <Text style={s.offerS}>{t("Trajet et hôtel au même endroit, avec un seul compte.")}</Text>
          <Tap onPress={() => router.push({ pathname: "/explorer", params: { section: "travel" } })} style={s.offerBtn} accessibilityRole="button">
            <Text style={s.offerBtnT}>{t("Explorer le pack")}</Text>
          </Tap>
        </View>
        </FadeIn>

        <View style={{ gap: 12 }}>
          <View style={s.head}>
            <Text style={s.h2} numberOfLines={1}>{city ? `${t("À la une à")} ${city}` : t("À la une")}</Text>
            <Tap onPress={() => router.push({ pathname: "/explorer", params: { section: "events" } })} hitSlop={8}>
              <Text style={s.more}>{t("Voir tout")}</Text>
            </Tap>
          </View>
          {!catalog && !error && (
            <View style={{ flexDirection: "row", gap: 14 }} accessibilityLabel={t("Chargement")}>
              <Skeleton width={290} height={230} radius={20} />
              <Skeleton width={120} height={230} radius={20} />
            </View>
          )}
          {!!error && !catalog && (
            <Tap onPress={reload} style={{ padding: 16, alignItems: "center", gap: 6 }}>
              <AppText color={C.bad}>{error}</AppText>
              <AppText color={C.primary}>{t("Réessayer")}</AppText>
            </Tap>
          )}
          {catalog && events.length === 0 && <AppText variant="small" muted>{t("Aucun événement pour cette ville pour le moment.")}</AppText>}
          {catalog && events.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {events.map((e) => <EventCard key={e.id} event={e} cta={t("Réserver")} from={t("dès")} />)}
            </ScrollView>
          )}
        </View>

        {catalog && catalog.eventKinds.length > 0 && (
          <FadeIn style={{ gap: 12 }}>
            <Text style={s.h2}>{t("Que voulez-vous faire ?")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {catalog.eventKinds.map((k) => (
                <Tap key={k.id} onPress={() => router.push({ pathname: "/explorer", params: { section: "events", kind: k.id } })} style={s.kind} accessibilityRole="button" accessibilityLabel={k.label}>
                  <View style={s.kindIcon}><Ionicons name={KIND_ICON[k.id] ?? "ticket-outline"} size={24} color={C.primary} /></View>
                  <Text style={s.kindT} numberOfLines={1}>{k.label}</Text>
                </Tap>
              ))}
            </ScrollView>
          </FadeIn>
        )}

        {catalog && catalog.categories.length > 0 && (
          <FadeIn style={{ gap: 12 }}>
            <View style={s.head}>
              <Text style={s.h2} numberOfLines={1}>{t("Invitations numériques")}</Text>
              <Tap onPress={() => router.push("/modeles")} hitSlop={8}><Text style={s.more}>{t("Voir les modèles")}</Text></Tap>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {catalog.categories.map((c) => <CategoryCard key={c.id} cat={c} from={t("dès")} />)}
            </ScrollView>
          </FadeIn>
        )}

        <FadeIn style={{ gap: 12 }}>
          <View style={s.head}>
            <Text style={s.h2} numberOfLines={1}>{t("Trajets populaires")}</Text>
            <Tap onPress={() => router.push({ pathname: "/explorer", params: { section: "travel" } })} hitSlop={8}><Text style={s.more}>{t("Voir tout")}</Text></Tap>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
            {ROUTES.map((r) => (
              <Tap key={`${r.from}-${r.to}`} onPress={() => router.push({ pathname: "/explorer", params: { section: "travel", from: r.from, city: r.to, mode: r.mode } })} style={s.route} accessibilityRole="button" accessibilityLabel={`${r.from} - ${r.to}, ${r.mode === "boat" ? t("Bateau") : t("Bus")}`}>
                <View style={s.routeIcon}><Ionicons name={r.mode === "boat" ? "boat-outline" : "bus-outline"} size={24} color={C.primary} /></View>
                <View style={{ gap: 2 }}>
                  <Text style={s.routeT} numberOfLines={1}>{r.from}</Text>
                  <Ionicons name="swap-vertical" size={16} color={C.muted} />
                  <Text style={s.routeT} numberOfLines={1}>{r.to}</Text>
                </View>
                <Text style={s.routeS}>{r.mode === "boat" ? t("Bateau") : t("Bus")} • {t("Voir les départs")}</Text>
              </Tap>
            ))}
          </ScrollView>
        </FadeIn>

        {hotels.length > 0 && (
          <FadeIn style={{ gap: 12 }}>
            <View style={s.head}>
              <Text style={s.h2} numberOfLines={1}>{t("Hôtels à découvrir")}</Text>
              <Tap onPress={() => router.push({ pathname: "/explorer", params: { section: "hotels" } })} hitSlop={8}><Text style={s.more}>{t("Voir tout")}</Text></Tap>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
              {hotels.map((h) => <HotelMini key={h.id} h={h} night={t("nuit")} from={t("dès")} />)}
            </ScrollView>
          </FadeIn>
        )}

        <FadeIn style={{ gap: 12 }}>
          <Text style={s.h2} numberOfLines={1}>{t("Comment ça marche")}</Text>
          <View style={s.steps}>
            {STEPS.map((st, i) => (
              <View key={st.title} style={s.step}>
                <View style={s.stepIcon}><Ionicons name={st.icon} size={22} color={C.onPrimary} /></View>
                {i < STEPS.length - 1 && <View style={s.stepLine} />}
                <View style={{ flex: 1, gap: 2, paddingBottom: i < STEPS.length - 1 ? 18 : 0 }}>
                  <Text style={s.whyT}>{t(st.title)}</Text>
                  <Text style={s.whyS}>{t(st.sub)}</Text>
                </View>
              </View>
            ))}
          </View>
        </FadeIn>

        <FadeIn style={{ gap: 12 }}>
          <View style={s.head}>
            <Text style={s.h2} numberOfLines={1}>{t("Pourquoi Aliko Event ?")}</Text>
            <Tap onPress={() => Linking.openURL(`${API_URL}/fonctionnalites`).catch(() => undefined)} hitSlop={8}><Text style={s.more}>{t("En savoir plus")}</Text></Tap>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }} style={{ marginHorizontal: -16, paddingLeft: 16 }}>
            {WHY.map((w) => (
              <View key={w.title} style={s.why}>
                <View style={s.whyIcon}><Ionicons name={w.icon} size={22} color={C.primary} /></View>
                <Text style={s.whyT}>{t(w.title)}</Text>
                <Text style={s.whyS}>{t(w.sub)}</Text>
              </View>
            ))}
          </ScrollView>
        </FadeIn>
      </ScrollView>

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicking(false)}>
          <View style={s.sheet}>
            <Text style={s.sheetT}>{t("Choisir la ville")}</Text>
            {["", ...cities].map((c) => (
              <Tap key={c || "all"} onPress={() => { haptic.select(); setCity(c); setPicking(false); }} style={s.sheetRow} accessibilityRole="button">
                <Text style={[s.sheetRowT, c === city && { color: C.primary, fontFamily: F.bold }]}>{c || t("Toutes les villes")}</Text>
                {c === city && <Ionicons name="checkmark" size={20} color={C.primary} />}
              </Tap>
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
    <Tap onPress={() => openEvent(event)} style={s.card} accessibilityRole="button" accessibilityLabel={event.title}>
      <View style={s.cover}>
        {!failed && <Image source={{ uri: event.cover ?? `${API_URL}/api/m/poster/${event.id}` }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />}
        <HeartButton item={{ kind: "event", id: event.id, data: event }} size={34} style={s.heartL} />
        {event.priceCents > 0 && <View style={s.price}><Text style={s.priceT}>{from} {usd(event.priceCents)}</Text></View>}
      </View>
      <View style={{ padding: 14, gap: 4 }}>
        <Text style={s.when} numberOfLines={1}>{shortDate(event.date)} • {event.place}</Text>
        <Text style={s.title} numberOfLines={1}>{event.title}</Text>
        <View style={s.cta}><Text style={s.ctaT}>{cta}</Text></View>
      </View>
    </Tap>
  );
}

function CategoryCard({ cat, from }: { cat: { id: string; label: string; photo: string; prices: { essentiel: number } }; from: string }) {
  const [failed, setFailed] = useState(false);
  const uri = cat.photo.startsWith("http") ? cat.photo : `${API_URL}${cat.photo}`;
  return (
    <Tap onPress={() => router.push("/modeles")} style={s.cat} accessibilityRole="button" accessibilityLabel={cat.label}>
      {!failed && !!cat.photo && <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />}
      <View style={s.catShade} />
      <Text style={s.catT} numberOfLines={1}>{cat.label}</Text>
      <Text style={s.catS}>{from} {usd(cat.prices.essentiel)}</Text>
    </Tap>
  );
}

function HotelMini({ h, night, from }: { h: HotelCard; night: string; from: string }) {
  return (
    <Tap onPress={() => router.push({ pathname: "/hotel/[id]", params: { id: h.id } })} style={s.hotel} accessibilityRole="button" accessibilityLabel={h.name}>
      <View style={s.hotelPhoto}>
        {h.photo ? <Image source={{ uri: h.photo }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Ionicons name="bed-outline" size={34} color={C.primary} />}
        <HeartButton item={{ kind: "hotel", id: h.id, data: h }} size={32} style={s.heartL} />
        {h.stars > 0 && <View style={s.stars}><Ionicons name="star" size={12} color={C.primary} /><Text style={s.starsT}>{h.stars}</Text></View>}
      </View>
      <View style={{ padding: 12, gap: 2 }}>
        <Text style={s.title} numberOfLines={1}>{h.name}</Text>
        <Text style={s.hotelCity} numberOfLines={1}>{h.city}</Text>
        {h.fromUsdCents != null && <Text style={s.hotelPrice}>{from} {usd(h.fromUsdCents)} / {night}</Text>}
      </View>
    </Tap>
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
  tile: { width: "100%", minHeight: 150, justifyContent: "space-between", padding: 16, borderRadius: 20, backgroundColor: C.card2 },
  tileIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  tileT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  tileS: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  offer: { overflow: "hidden", borderRadius: 24, padding: 20, gap: 10, backgroundColor: C.primary },
  offerVeil: { ...StyleSheet.absoluteFillObject, backgroundColor: C.primary, opacity: 0.78 },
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
  heartL: { position: "absolute", top: 10, left: 10 },
  stars: { position: "absolute", top: 10, right: 10, flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: "#FFFFFF" },
  starsT: { color: C.text, fontFamily: F.bold, fontSize: 12 },
  hotelCity: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  hotelPrice: { color: C.primary, fontFamily: H.bold, fontSize: 14, marginTop: 4 },
  route: { width: 190, gap: 12, padding: 16, borderRadius: 20, backgroundColor: C.card2 },
  routeIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  routeT: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  routeS: { color: C.primary, fontFamily: F.semibold, fontSize: 12 },
  steps: { padding: 16, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  step: { flexDirection: "row", gap: 14 },
  stepIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  stepLine: { position: "absolute", left: 21, top: 48, bottom: 4, width: 2, borderRadius: 1, backgroundColor: C.border },
  why: { width: 220, gap: 8, padding: 16, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  whyIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  whyT: { color: C.text, fontFamily: H.bold, fontSize: 15 },
  whyS: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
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
