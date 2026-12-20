// Composants de base de la Super-App v3 (maquette Stitch) : texte, bouton, champ, puce, carte, badge.
// Les écrans existants gardent lib/ui.tsx jusqu'à leur remplacement (étapes 1 à 3).
import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from "react-native";

import { F, H } from "./fonts";
import { C, R, themed } from "./theme";

type Variant = "title" | "heading" | "body" | "small" | "label";
const TEXT: Record<Variant, { fontFamily: string; fontSize: number; lineHeight: number }> = {
  title: { fontFamily: H.extrabold, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: H.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: F.regular, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: F.bold, fontSize: 13, lineHeight: 18 },
};

export function AppText({ variant = "body", muted, color, style, children, numberOfLines }: { variant?: Variant; muted?: boolean; color?: string; style?: object; children: ReactNode; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[TEXT[variant], { color: color ?? (muted ? C.muted : C.text) }, style]}>{children}</Text>;
}

export function Button({ label, onPress, variant = "primary", disabled, busy, style, icon }: { label: string; onPress: () => void; variant?: "primary" | "secondary" | "ghost"; disabled?: boolean; busy?: boolean; style?: ViewStyle; icon?: ReactNode }) {
  const off = disabled || busy;
  const fg = variant === "primary" ? C.onPrimary : C.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [s.btn, variant === "primary" && s.btnPrimary, variant === "secondary" && s.btnSecondary, (pressed || off) && { opacity: 0.6 }, style]}
    >
      {icon}
      <Text style={{ color: fg, fontFamily: F.bold, fontSize: 15 }} numberOfLines={1}>{busy ? "…" : label}</Text>
    </Pressable>
  );
}

/** Champ avec étiquette au-dessus, aide et erreur ; hauteur 48 pour un toucher confortable. */
export function Field({ label, error, hint, style, ...input }: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.text, fontFamily: F.bold, fontSize: 13 }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.muted}
        {...input}
        style={[s.input, error ? { borderColor: C.bad } : null, input.multiline && { minHeight: 96, textAlignVertical: "top", paddingTop: 12 }, style]}
      />
      {!!error && <Text style={{ color: C.bad, fontFamily: F.medium, fontSize: 12 }}>{error}</Text>}
      {!!hint && !error && <Text style={{ color: C.muted, fontFamily: F.regular, fontSize: 12 }}>{hint}</Text>}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[s.chip, selected && { backgroundColor: C.primary, borderColor: C.primary }]}
    >
      <Text style={{ color: selected ? C.onPrimary : C.text, fontFamily: F.bold, fontSize: 13 }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const body = <View style={[s.card, style]}>{children}</View>;
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>{body}</Pressable> : body;
}

/** Badge : le texte porte toujours le sens (pas seulement la couleur). */
export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "ok" | "wait" | "gold" }) {
  const t = { neutral: [C.card2, C.text], ok: [C.card2, C.primary], wait: [C.card2, C.primary], gold: [C.primary, C.onPrimary] }[tone];
  return <Text style={{ backgroundColor: t[0], color: t[1], fontFamily: F.bold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, overflow: "hidden", alignSelf: "flex-start" }} numberOfLines={1}>{label}</Text>;
}

const s = themed(() => StyleSheet.create({
  btn: { minHeight: 52, borderRadius: R.btn, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  btnPrimary: { backgroundColor: C.primary },
  btnSecondary: { borderWidth: 1.5, borderColor: C.primary, backgroundColor: "transparent" },
  input: { minHeight: 48, borderRadius: R.field, borderWidth: 1, borderColor: C.field, backgroundColor: C.card, color: C.text, fontFamily: F.regular, fontSize: 15, paddingHorizontal: 14 },
  chip: { minHeight: 40, borderRadius: R.pill, borderWidth: 1, borderColor: C.field, backgroundColor: C.card, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 14, shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
}));
