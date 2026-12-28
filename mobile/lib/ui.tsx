import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { C, R, themed, useTheme } from "./theme";
import { F, H } from "./fonts";
import { useI18n } from "./i18n";
import { dateTbd, monthShort } from "./locale";

/** « 2026-12-20 » → « 20 déc. 2026 » */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return dateTbd();
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${monthShort(m)} ${y}`;
}

/** En-tête d'écran : titre à gauche, action facultative à droite, zone sûre gérée. */
export function ScreenHeader({ title, subtitle, right, logo, onSettings }: { title: string; subtitle?: string; right?: ReactNode; logo?: boolean; onSettings?: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 12 }]}>
      {logo && <Image source={require("../assets/icon.png")} style={s.logo} />}
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text>}
      </View>
      {right}
      {onSettings && (
        <Pressable onPress={onSettings} hitSlop={10} accessibilityLabel={t("Paramètres", "Settings")} style={s.gear}>
          <Ionicons name="settings-outline" size={22} color={C.text} />
        </Pressable>
      )}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const body = <View style={[s.card, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.8 }}>{body}</Pressable> : body;
}

export function Button({ label, onPress, variant = "primary", disabled, style }: { label: string; onPress: () => void; variant?: "primary" | "ghost"; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, variant === "ghost" ? s.btnGhost : s.btnPrimary, (pressed || disabled) && { opacity: 0.6 }, style]}
    >
      <Text style={[s.btnT, variant === "ghost" ? { color: C.gold } : { color: C.bg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, tone = "muted" }: { label: string; tone?: "muted" | "ok" | "gold" }) {
  const color = tone === "ok" ? C.ok : tone === "gold" ? C.gold : C.muted;
  return <Text style={[s.pill, { color, borderColor: color }]} numberOfLines={1}>{label}</Text>;
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, paddingHorizontal: 24, gap: 6 }}>
      <Text style={{ color: C.text, fontFamily: F.semibold, fontSize: 15, textAlign: "center" }}>{title}</Text>
      {!!text && <Text style={{ color: C.muted, fontFamily: F.regular, fontSize: 13, textAlign: "center" }}>{text}</Text>}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  logo: { width: 38, height: 38, borderRadius: 19 },
  gear: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 10, gap: 12 },
  title: { color: C.text, fontFamily: H.bold, fontSize: 22 },
  subtitle: { color: C.muted, fontFamily: F.regular, fontSize: 13, marginTop: 2 },
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, padding: 14 },
  btn: { borderRadius: R.btn, paddingVertical: 11, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: C.gold },
  btnGhost: { borderColor: C.gold, borderWidth: 1 },
  btnT: { fontFamily: F.bold, fontSize: 14 },
  pill: { borderWidth: 1, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 2, fontFamily: F.regular, fontSize: 11, overflow: "hidden" },
}));
