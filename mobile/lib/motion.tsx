// Mouvement et retours tactiles de l'app (règles : motion-and-haptics).
// - Chaque interaction qui valide est acquittée tout de suite ; le mouvement décore l'état, il ne le porte jamais.
// - « Animations réduites » du téléphone : plus de mouvement, l'état final apparaît directement.
// - Les vibrations passent par une seule table et un seul interrupteur (Réglages > Vibrations).
// - Toute animation est interruptible : aucune ne bloque un appui.
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Pressable, PressableProps, StyleProp, View, ViewStyle } from "react-native";

import { C, useTheme } from "./theme";

// ---- Animations réduites : lu une fois, mis à jour quand le réglage du téléphone change.
let reduced = false;
AccessibilityInfo.isReduceMotionEnabled().then((v) => { reduced = v; }).catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => { reduced = v; });
export const isReduced = () => reduced;

/** Rôles de durée (ms) : appui, court, moyen, long. */
export const D = { press: 90, short: 180, medium: 320, long: 560 } as const;

// ---- Vibrations : une table d'événements, un interrupteur central.
const HAPTIC_KEY = "aliko_haptics";
let hapticsOn = true;
SecureStore.getItemAsync(HAPTIC_KEY).then((v) => { if (v === "0") hapticsOn = false; }).catch(() => {});
export const hapticsEnabled = () => hapticsOn;
export function setHapticsEnabled(on: boolean) {
  hapticsOn = on;
  SecureStore.setItemAsync(HAPTIC_KEY, on ? "1" : "0").catch(() => {});
}
const fire = (f: () => Promise<void>) => { if (hapticsOn) { try { f().catch(() => {}); } catch { /* module absent : sans vibration */ } } };
/** select : changement d'onglet ou de choix · commit : action validée · reject : saisie refusée · success : tâche terminée. */
export const haptic = {
  select: () => fire(() => Haptics.selectionAsync()),
  commit: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  reject: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
};

/** Interrupteur « Vibrations » des Réglages. */
export function useHapticsSetting(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(hapticsOn);
  useEffect(() => { SecureStore.getItemAsync(HAPTIC_KEY).then((v) => setOn(v !== "0")).catch(() => {}); }, []);
  return [on, (v: boolean) => { setOn(v); setHapticsEnabled(v); }];
}

/** Apparition douce : fondu + léger glissement vers le haut. Sans mouvement si les animations sont réduites. */
export function FadeIn({ delay = 0, y = 14, duration = D.medium, style, children }: { delay?: number; y?: number; duration?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { v.setValue(1); return; }
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, duration]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);

/** Zone tactile avec retour immédiat : légère réduction à l'appui, retour souple au relâchement. */
export function Tap({ scaleTo = 0.97, feel, style, onPress, onPressIn, onPressOut, children, ...rest }: Omit<PressableProps, "style" | "children"> & { scaleTo?: number; feel?: "select" | "commit"; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const sc = useRef(new Animated.Value(1)).current;
  const go = (to: number, d: number) => {
    if (reduced) { sc.setValue(1); return; }
    Animated.timing(sc, { toValue: to, duration: d, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  };
  return (
    <APressable
      {...rest}
      onPressIn={(e) => { go(scaleTo, D.press); onPressIn?.(e); }}
      onPressOut={(e) => { go(1, D.short); onPressOut?.(e); }}
      onPress={(e) => { if (feel) haptic[feel](); onPress?.(e); }}
      style={[style, { transform: [{ scale: sc }] }]}
    >
      {children}
    </APressable>
  );
}

/** Secousse brève pour une saisie refusée (avec vibration légère). Sans secousse si les animations sont réduites. */
export function useShake() {
  const x = useRef(new Animated.Value(0)).current;
  const shake = useCallback(() => {
    haptic.reject();
    if (reduced) return;
    x.setValue(0);
    Animated.sequence([-10, 9, -6, 4, 0].map((v) => Animated.timing(x, { toValue: v, duration: 55, useNativeDriver: true }))).start();
  }, [x]);
  return { x, shake, style: { transform: [{ translateX: x }] } };
}

/** Bloc de chargement qui respire ; il s'arrête quand l'app passe en arrière-plan et reste fixe si les animations sont réduites. */
export function Skeleton({ width, height, radius = 12, style }: { width?: number | `${number}%`; height: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  useTheme();
  const v = useRef(new Animated.Value(reduced ? 0.7 : 0.5)).current;
  useEffect(() => {
    if (reduced) return;
    let loop: Animated.CompositeAnimation | null = null;
    const start = () => {
      loop = Animated.loop(Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]));
      loop.start();
    };
    const stop = () => { loop?.stop(); loop = null; };
    start();
    const sub = AppState.addEventListener("change", (st) => { if (st === "active") { if (!loop) start(); } else stop(); });
    return () => { stop(); sub.remove(); };
  }, [v]);
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: C.card2, opacity: v }, style]} />;
}

/** Validation réussie : pastille qui rebondit une fois, onde qui s'éteint, vibration de réussite. Jouée une seule fois. */
export function SuccessMark({ size = 88 }: { size?: number }) {
  useTheme();
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const ring = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    haptic.success();
    if (reduced) return;
    const a = Animated.spring(pop, { toValue: 1, friction: 5, tension: 130, useNativeDriver: true });
    const b = Animated.timing(ring, { toValue: 1, duration: 700, delay: 120, easing: Easing.out(Easing.quad), useNativeDriver: true });
    a.start(); b.start();
    return () => { a.stop(); b.stop(); };
  }, [pop, ring]);
  return (
    <View style={{ width: size * 1.7, height: size * 1.7, alignItems: "center", justifyContent: "center" }} accessible accessibilityRole="image" accessibilityLabel="OK">
      <Animated.View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: C.primary, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.6] }) }] }} />
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", transform: [{ scale: pop }] }}>
        <Ionicons name="checkmark" size={size * 0.55} color={C.onPrimary} />
      </Animated.View>
    </View>
  );
}
