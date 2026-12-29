import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { F, H } from "../lib/fonts";
import { LANGS, useI18n } from "../lib/i18n";
import { Button } from "../lib/kit";
import { FadeIn, haptic, isReduced } from "../lib/motion";
import { markOnboarded } from "../lib/onboarding";
import { C, themed, useTheme } from "../lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;
const SLIDES: { icon: IconName; side: [IconName, IconName]; fr: [string, string]; en: [string, string] }[] = [
  {
    icon: "mail-open", side: ["heart", "qr-code"],
    fr: ["Des invitations qui font envie", "Choisissez un modèle, personnalisez-le et envoyez-le par lien ou WhatsApp. Vos invités répondent en un geste."],
    en: ["Invitations people love", "Pick a template, make it yours and send it by link or WhatsApp. Your guests reply in one tap."],
  },
  {
    icon: "ticket", side: ["musical-notes", "bed"],
    fr: ["Billets et hôtels au même endroit", "Achetez vos billets avec QR code d'entrée et demandez une chambre d'hôtel depuis votre téléphone."],
    en: ["Tickets and hotels in one place", "Buy tickets with an entry QR code and request a hotel room from your phone."],
  },
  {
    icon: "boat", side: ["bus", "qr-code"],
    fr: ["Voyagez en bateau ou en bus", "Réservez votre place à bord et présentez votre billet QR à l'embarquement."],
    en: ["Travel by boat or bus", "Book your seat and show your QR ticket when you board."],
  },
];

/** Marque l'accueil comme vu, puis ouvre la connexion. */
async function finishOnboarding() {
  await markOnboarded();
  router.replace("/login");
}

// Bienvenue (première ouverture) : trois écrans qui montrent la valeur de l'app avant de demander un compte.
export default function Bienvenue() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { t, lang, setLang } = useI18n();
  const scrollX = useRef(new Animated.Value(0)).current;
  const list = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const last = page === SLIDES.length - 1;

  const goTo = (i: number) => { list.current?.scrollTo({ x: i * width, animated: !isReduced() }); };
  const next = () => { if (last) { haptic.commit(); finishOnboarding(); } else goTo(page + 1); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <View style={s.langs}>
          {LANGS.map((l) => (
            <Pressable key={l.id} onPress={() => { haptic.select(); setLang(l.id); }} style={[s.lang, lang === l.id && { backgroundColor: C.primary }]} accessibilityRole="button" accessibilityLabel={l.label} accessibilityState={{ selected: lang === l.id }}>
              <Text style={[s.langT, lang === l.id && { color: C.onPrimary, fontFamily: F.bold }]}>{l.id.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
        {!last && (
          <Pressable onPress={finishOnboarding} hitSlop={12} accessibilityRole="button">
            <Text style={s.skip}>{t("Passer", "Skip")}</Text>
          </Pressable>
        )}
      </View>

      <Animated.ScrollView
        ref={list}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
        onMomentumScrollEnd={(e) => {
          const p = Math.round(e.nativeEvent.contentOffset.x / width);
          if (p !== page) { setPage(p); haptic.select(); }
        }}
        style={{ flex: 1 }}
      >
        {SLIDES.map((sl, i) => {
          const input = [(i - 1) * width, i * width, (i + 1) * width];
          const shift = scrollX.interpolate({ inputRange: input, outputRange: [width * 0.35, 0, -width * 0.35], extrapolate: "clamp" });
          const fade = scrollX.interpolate({ inputRange: input, outputRange: [0, 1, 0], extrapolate: "clamp" });
          const pop = scrollX.interpolate({ inputRange: input, outputRange: [0.7, 1, 0.7], extrapolate: "clamp" });
          const [title, body] = lang === "en" ? sl.en : sl.fr;
          return (
            <View key={i} style={{ width, paddingHorizontal: 28, alignItems: "center", justifyContent: "center" }}>
              <Animated.View style={[s.art, { opacity: fade, transform: [{ translateX: shift }, { scale: pop }] }]}>
                <View style={s.disc}>
                  <Ionicons name={sl.icon} size={92} color={C.primary} />
                </View>
                <View style={[s.badge, { top: 6, right: 4 }]}><Ionicons name={sl.side[0]} size={26} color={C.onPrimary} /></View>
                <View style={[s.badge, { bottom: 10, left: 0 }]}><Ionicons name={sl.side[1]} size={26} color={C.onPrimary} /></View>
              </Animated.View>
              <Animated.View style={{ opacity: fade, alignItems: "center", gap: 12, transform: [{ translateX: Animated.multiply(shift, 0.5) }] }}>
                <Text style={s.title}>{lang === "sw" ? t(title) : title}</Text>
                <Text style={s.body}>{lang === "sw" ? t(body) : body}</Text>
              </Animated.View>
            </View>
          );
        })}
      </Animated.ScrollView>

      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 14) + 8 }]}>
        <View style={s.dots}>
          {SLIDES.map((_, i) => {
            const input = [(i - 1) * width, i * width, (i + 1) * width];
            return (
              <Animated.View
                key={i}
                style={[s.dot, {
                  width: scrollX.interpolate({ inputRange: input, outputRange: [8, 26, 8], extrapolate: "clamp" }),
                  opacity: scrollX.interpolate({ inputRange: input, outputRange: [0.35, 1, 0.35], extrapolate: "clamp" }),
                }]}
              />
            );
          })}
        </View>
        <FadeIn delay={200} y={8}>
          <Button label={last ? t("Commencer", "Get started") : t("Suivant", "Next")} onPress={next} />
        </FadeIn>
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 },
  langs: { flexDirection: "row", gap: 6 },
  lang: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  langT: { color: C.muted, fontFamily: F.medium, fontSize: 12 },
  skip: { color: C.muted, fontFamily: F.bold, fontSize: 14 },
  art: { width: 250, height: 250, alignItems: "center", justifyContent: "center", marginBottom: 36 },
  disc: { width: 210, height: 210, borderRadius: 105, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", width: 56, height: 56, borderRadius: 28, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  title: { color: C.text, fontFamily: H.extrabold, fontSize: 26, lineHeight: 32, textAlign: "center" },
  body: { color: C.muted, fontFamily: F.regular, fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 330 },
  foot: { paddingHorizontal: 24, gap: 22 },
  dots: { flexDirection: "row", gap: 6, alignSelf: "center", alignItems: "center", height: 8 },
  dot: { height: 8, borderRadius: 4, backgroundColor: C.primary },
}));
