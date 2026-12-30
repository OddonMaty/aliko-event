// Éléments communs de la Super-App, fidèles à la maquette : en-tête (avatar, marque, recherche) et barre d'onglets à pastille.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps, ReactNode, useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMe } from "./data";
import { F, H } from "./fonts";
import { useI18n } from "./i18n";
import { LogoCompact } from "./logo";
import { haptic, isReduced } from "./motion";
import { C, themed, useTheme } from "./theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

/** Pastille ronde avec l'initiale du nom (pas encore de photo de profil). */
export function Avatar({ name, size = 40 }: { name?: string; size?: number }) {
  useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: C.onPrimary, fontFamily: H.bold, fontSize: size * 0.42 }}>{(name ?? "?").trim().slice(0, 1).toUpperCase() || "?"}</Text>
    </View>
  );
}

/** En-tête des onglets Explorer, Mes Pass, Créer, Profil : avatar, « Aliko Event » en vert, loupe. */
export function AppHeader({ right }: { right?: ReactNode }) {
  useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const me = useMe();
  return (
    <View style={[s.header, { paddingTop: insets.top + 10 }]}>
      <Pressable onPress={() => router.push("/(tabs)/profil")} accessibilityRole="button" accessibilityLabel={t("Profil", "Profile")}>
        <Avatar name={me?.name} />
      </Pressable>
      <View style={s.brand}><LogoCompact height={30} /></View>
      {right ?? (
        <Pressable onPress={() => router.push({ pathname: "/(tabs)/explorer", params: { section: "events" } })} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Rechercher", "Search")} style={s.iconBtn}>
          <Ionicons name="search" size={24} color={C.text} />
        </Pressable>
      )}
    </View>
  );
}

const TAB_ICONS: Record<string, [IconName, IconName]> = {
  index: ["home", "home-outline"],
  explorer: ["compass", "compass-outline"],
  "mes-pass": ["qr-code", "qr-code-outline"],
  creer: ["add-circle", "add-circle-outline"],
  profil: ["person", "person-outline"],
};

/** Icône d'onglet : petit rebond quand l'onglet devient actif (rien si les animations sont réduites). */
function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const sc = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!focused || isReduced()) { sc.setValue(1); return; }
    sc.setValue(0.78);
    const a = Animated.spring(sc, { toValue: 1, friction: 4, tension: 220, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [focused, sc]);
  return (
    <Animated.View style={{ transform: [{ scale: sc }] }}>
      <Ionicons name={name} size={24} color={focused ? C.primary : C.muted} />
    </Animated.View>
  );
}

type TabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; href?: unknown } }>;
  navigation: { emit: (e: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented: boolean }; navigate: (name: string) => void };
};

/** Barre d'onglets : l'onglet actif est une pastille verte pleine (icône + nom en blanc). */
export function TabBar({ state, descriptors, navigation }: TabBarProps) {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route, i) => {
        // Seuls les 5 onglets de la maquette ont une icône dans la barre. Tout autre écran rangé dans les onglets
        // (ex. « mes-invitations ») reste caché : expo-router retire `href` des options, donc on ne peut pas s'y fier.
        // Il allume l'icône « Créer » quand il est ouvert.
        if (!(route.name in TAB_ICONS)) return null;
        const focused = state.index === i || (route.name === "creer" && state.routes[state.index]?.name === "mes-invitations");
        const icons = TAB_ICONS[route.name];
        const label = descriptors[route.key]?.options.title ?? route.name;
        const press = () => {
          const ev = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !ev.defaultPrevented) navigation.navigate(route.name);
        };
        return (
          <Pressable key={route.key} onPress={() => { if (!focused) haptic.select(); press(); }} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={s.tab}>
            <View style={s.pill}>
              <TabIcon name={focused ? icons[0] : icons[1]} focused={focused} />
              <Text style={[s.label, { color: focused ? C.primary : C.muted, fontFamily: focused ? F.bold : F.medium }]} numberOfLines={1}>{label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.bg },
  brand: { flex: 1, alignItems: "flex-start" },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  bar: { flexDirection: "row", backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 8, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  pill: { minWidth: 62, height: 52, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { fontSize: 11 },
}));
