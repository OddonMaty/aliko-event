// Cartes d'événement partagées : le slider « À la une » de l'accueil (3 cartes, la suivante dépasse) et la ligne « affiche à gauche » de la liste Explorer.
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Image, NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { openEvent } from "./actions";
import { API_URL, CatalogEvent, usd } from "./api";
import { HeartButton } from "./favorites";
import { F, H } from "./fonts";
import { useI18n } from "./i18n";
import { monthShort } from "./locale";
import { isReduced, Tap } from "./motion";
import { C, themed, useTheme } from "./theme";

const GAP = 12;
const SIDE = 16;
const AUTO_MS = 5000;

/** « 2026-12-20 » → « 20 déc. » */
export function shortDate(iso: string) {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return m && d ? `${d} ${monthShort(m)}` : iso;
}

const posterUri = (e: CatalogEvent) => e.cover ?? `${API_URL}/api/m/poster/${e.id}`;

/** Image de l'événement ; une couleur unie la remplace si le chargement échoue. */
function Poster({ event, style }: { event: CatalogEvent; style: object }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={[{ backgroundColor: C.card2, overflow: "hidden" }, style]}>
      {!failed && <Image source={{ uri: posterUri(event) }} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />}
      {failed && <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}><Ionicons name="ticket-outline" size={30} color={C.muted} /></View>}
    </View>
  );
}

/** Slider horizontal de l'accueil : une carte à la fois (accrochage), la suivante dépasse sur le bord, défilement automatique doux. */
export function OffersSlider({ events, kindLabel }: { events: CatalogEvent[]; kindLabel: (id: string) => string }) {
  useTheme();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const list = events.slice(0, 3);
  const cardW = Math.round(list.length > 1 ? width - 56 : width - SIDE * 2);
  const step = cardW + GAP;
  const ref = useRef<ScrollView>(null);
  const index = useRef(0);
  const lastTouch = useRef(0);
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(true);

  // Le défilement automatique ne tourne que si l'accueil est affiché, plus d'une carte, et animations non réduites.
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => {
    if (!focused || list.length < 2 || isReduced()) return;
    const id = setInterval(() => {
      if (Date.now() - lastTouch.current < AUTO_MS + 2000) return;
      const next = (index.current + 1) % list.length;
      index.current = next;
      setActive(next);
      ref.current?.scrollTo({ x: next * step, animated: true });
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [focused, list.length, step]);

  function onEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
    index.current = i;
    setActive(i);
  }

  return (
    <View style={{ gap: 12 }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        onScrollBeginDrag={() => { lastTouch.current = Date.now(); }}
        onMomentumScrollEnd={onEnd}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: SIDE }}
        style={{ marginHorizontal: -SIDE }}
      >
        {list.map((e) => (
          <Tap key={e.id} onPress={() => openEvent(e)} style={[s.offer, { width: cardW }]} accessibilityRole="button" accessibilityLabel={e.title}>
            <View style={s.offerText}>
              <Text style={s.kind} numberOfLines={1}>{kindLabel(e.kind)}</Text>
              <Text style={s.offerT} numberOfLines={2}>{e.title}</Text>
              <Text style={s.offerS} numberOfLines={1}>{shortDate(e.date)} • {e.place}</Text>
              <View style={s.offerFoot}>
                <View style={s.cta}><Text style={s.ctaT}>{t("Réserver")}</Text></View>
                {e.priceCents > 0 && <Text style={s.offerPrice} numberOfLines={1}>{t("dès")} {usd(e.priceCents)}</Text>}
              </View>
            </View>
            <View style={s.offerImgWrap}>
              <Poster event={e} style={s.offerImg} />
              <HeartButton item={{ kind: "event", id: e.id, data: e }} size={30} style={{ position: "absolute", top: 8, right: 8 }} />
            </View>
          </Tap>
        ))}
      </ScrollView>
      {list.length > 1 && (
        <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {list.map((e, i) => <View key={e.id} style={[s.dot, i === active && s.dotOn]} />)}
        </View>
      )}
    </View>
  );
}

/** Ligne « affiche à gauche » de la liste d'événements (Explorer → Événements → Voir tout). */
export function EventRow({ event, kindLabel }: { event: CatalogEvent; kindLabel: string }) {
  useTheme();
  const { t } = useI18n();
  return (
    <Tap onPress={() => openEvent(event)} style={s.row} accessibilityRole="button" accessibilityLabel={event.title}>
      <View>
        <Poster event={event} style={s.rowImg} />
        <HeartButton item={{ kind: "event", id: event.id, data: event }} size={32} style={{ position: "absolute", top: 8, left: 8 }} />
      </View>
      <View style={s.rowText}>
        <Text style={s.kind} numberOfLines={1}>{kindLabel}</Text>
        <Text style={s.rowT} numberOfLines={2}>{event.title}</Text>
        <Text style={s.offerS} numberOfLines={1}>{shortDate(event.date)} • {event.place}</Text>
        <View style={{ flex: 1 }} />
        {event.priceCents > 0
          ? <Text style={s.rowPrice}>{t("dès")} {usd(event.priceCents)}</Text>
          : <Text style={s.offerS}>{t("Gratuit")}</Text>}
      </View>
    </Tap>
  );
}

const s = themed(() => StyleSheet.create({
  offer: { flexDirection: "row", height: 164, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, overflow: "hidden" },
  offerText: { flex: 1, padding: 14, gap: 4 },
  kind: { color: C.primary, fontFamily: F.semibold, fontSize: 12 },
  offerT: { color: C.text, fontFamily: H.bold, fontSize: 16, lineHeight: 21 },
  offerS: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  offerFoot: { flex: 1, justifyContent: "flex-end", gap: 6 },
  offerPrice: { color: C.text, fontFamily: H.bold, fontSize: 14 },
  cta: { alignSelf: "flex-start", height: 34, paddingHorizontal: 16, borderRadius: 10, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  ctaT: { color: C.onPrimary, fontFamily: F.semibold, fontSize: 13 },
  offerImgWrap: { width: "38%", padding: 8 },
  offerImg: { flex: 1, borderRadius: 14 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.border },
  dotOn: { width: 20, backgroundColor: C.primary },
  row: { flexDirection: "row", gap: 14, padding: 10, borderRadius: 20, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  rowImg: { width: 112, height: 150, borderRadius: 14 },
  rowText: { flex: 1, paddingVertical: 4, paddingRight: 4, gap: 4 },
  rowT: { color: C.text, fontFamily: H.bold, fontSize: 16, lineHeight: 21 },
  rowPrice: { color: C.primary, fontFamily: H.extrabold, fontSize: 16 },
}));
