// Ouverture de l'app : le cercle du logo s'ouvre, le « a » apparaît, le point tombe et rebondit, puis « EVENT ».
// Un appui l'interrompt ; avec « animations réduites », l'image finale s'affiche brièvement sans mouvement.
import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";

import { F, H } from "./fonts";
import { useI18n } from "./i18n";
import { isReduced } from "./motion";
import { C, useTheme } from "./theme";

// Géométrie du symbole du kit de logos (2048 × 1748) : cercle, lettre « a », point.
const W = 2048, HH = 1748;
const CIRCLE = { x: 65, y: 65, s: 1618 };
const LETTER = { x: 465, y: 525, s: 698 };
const DOT = { x: 1728, y: 1079, s: 270 };
const A_IMG = require("../assets/intro-a.png");

export function Intro({ onDone }: { onDone: () => void }) {
  const { dark } = useTheme();
  const { t } = useI18n();
  const circle = useRef(new Animated.Value(0)).current;
  const letter = useRef(new Animated.Value(0)).current;
  const dot = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const finished = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (isReduced()) { onDone(); return; }
    Animated.timing(out, { toValue: 0, duration: 240, useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    if (isReduced()) {
      [circle, letter, dot, word].forEach((v) => v.setValue(1));
      timer.current = setTimeout(finish, 700);
      return () => { if (timer.current) clearTimeout(timer.current); };
    }
    const seq = Animated.parallel([
      Animated.spring(circle, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
      Animated.sequence([Animated.delay(260), Animated.spring(letter, { toValue: 1, friction: 6, tension: 110, useNativeDriver: true })]),
      Animated.sequence([Animated.delay(520), Animated.spring(dot, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true })]),
      Animated.sequence([Animated.delay(900), Animated.timing(word, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
    ]);
    seq.start();
    timer.current = setTimeout(finish, 1900);
    return () => { seq.stop(); if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const green = dark ? "#2FBF71" : "#0B7A4B";
  const ink = dark ? "#111111" : "#FCF9F5";
  const SIZE = 230;
  const k = SIZE / W;
  const box = { width: SIZE, height: HH * k };
  const abs = (g: { x: number; y: number; s: number }) => ({ position: "absolute" as const, left: g.x * k, top: g.y * k, width: g.s * k, height: g.s * k });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: out, zIndex: 100 }]} pointerEvents="auto">
      <Pressable style={[styles.fill, { backgroundColor: C.bg }]} onPress={finish} accessibilityRole="button" accessibilityLabel="Aliko Event">
        <View style={box}>
          <Animated.View style={[abs(CIRCLE), { borderRadius: (CIRCLE.s * k) / 2, backgroundColor: green, opacity: circle, transform: [{ scale: circle.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }]} />
          <Animated.Image source={A_IMG} resizeMode="contain" style={[abs(LETTER), { tintColor: ink, opacity: letter, transform: [{ scale: letter.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }]} />
          <Animated.View style={[abs(DOT), { borderRadius: (DOT.s * k) / 2, backgroundColor: green, opacity: dot.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1], extrapolate: "clamp" }), transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [-90, 0] }) }] }]} />
        </View>
        <Animated.View style={{ alignItems: "center", marginTop: 26, opacity: word, transform: [{ translateY: word.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
          <Text style={[styles.event, { color: C.primary }]}>EVENT</Text>
          <Text style={[styles.tag, { color: C.muted }]}>{t("Invitations · Billets · Hôtels · Voyages", "Invitations · Tickets · Hotels · Trips")}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: "center", justifyContent: "center" },
  event: { fontFamily: H.extrabold, fontSize: 26, letterSpacing: 10, marginRight: -10 },
  tag: { fontFamily: F.medium, fontSize: 13, marginTop: 10 },
});
