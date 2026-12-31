import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { openWeb } from "../lib/data";
import { LANGS, useI18n } from "../lib/i18n";
import { C, Mode, themed, useTheme } from "../lib/theme";
import { F, H } from "../lib/fonts";
import { haptic, useHapticsSetting } from "../lib/motion";
import { Card } from "../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

const MODES: { mode: Mode; label: string; hint?: string; icon: IconName }[] = [
  { mode: "light", label: "Clair", icon: "sunny-outline" },
  { mode: "dark", label: "Sombre", icon: "moon-outline" },
  { mode: "auto", label: "Automatique", hint: "Suit le réglage du téléphone", icon: "phone-portrait-outline" },
];

const LEGAL: { icon: IconName; label: string; path: string }[] = [
  { icon: "document-text-outline", label: "Conditions d'utilisation", path: "/cgu" },
  { icon: "shield-checkmark-outline", label: "Confidentialité", path: "/confidentialite" },
  { icon: "return-down-back-outline", label: "Remboursement", path: "/remboursement" },
];

// Paramètres de l'application (≠ Profil) : langue, apparence, vibrations, informations légales, aide, à propos. Rien qui concerne le compte ou les données de l'utilisateur.
export default function Reglages() {
  const { mode, setMode } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [vib, setVib] = useHapticsSetting();
  const version = Constants.expoConfig?.version ?? "1.0.0";
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={s.h2}>{t("Langue de l'application")}</Text>
      <Card style={{ padding: 0 }}>
        {LANGS.map((l, i) => (
          <Pressable key={l.id} style={[s.row, i > 0 && s.sep]} onPress={() => setLang(l.id)} accessibilityRole="radio" accessibilityState={{ selected: lang === l.id }}>
            <Ionicons name="language-outline" size={20} color={C.gold} />
            <Text style={[s.label, { flex: 1 }]}>{l.label}</Text>
            <Ionicons name={lang === l.id ? "radio-button-on" : "radio-button-off"} size={22} color={lang === l.id ? C.gold : C.muted} />
          </Pressable>
        ))}
      </Card>

      <Text style={s.h2}>{t("Apparence")}</Text>
      <Card style={{ padding: 0 }}>
        {MODES.map((m, i) => (
          <Pressable key={m.mode} style={[s.row, i > 0 && s.sep]} onPress={() => setMode(m.mode)} accessibilityRole="radio" accessibilityState={{ selected: mode === m.mode }}>
            <Ionicons name={m.icon} size={20} color={C.gold} />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{t(m.label)}</Text>
              {!!m.hint && <Text style={s.hint}>{t(m.hint)}</Text>}
            </View>
            <Ionicons name={mode === m.mode ? "radio-button-on" : "radio-button-off"} size={22} color={mode === m.mode ? C.gold : C.muted} />
          </Pressable>
        ))}
      </Card>

      <Text style={s.h2}>{t("Retour tactile")}</Text>
      <Card style={{ padding: 0 }}>
        <View style={s.row}>
          <Ionicons name="pulse-outline" size={20} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>{t("Vibrations")}</Text>
            <Text style={s.hint}>{t("Un léger retour quand une action est validée")}</Text>
          </View>
          <Switch value={vib} onValueChange={(v) => { setVib(v); if (v) haptic.select(); }} trackColor={{ true: C.primary, false: C.border }} thumbColor="#FFFFFF" accessibilityLabel={t("Vibrations")} />
        </View>
      </Card>

      <Text style={s.h2}>{t("Informations légales")}</Text>
      <Card style={{ padding: 0 }}>
        {LEGAL.map((l, i) => (
          <Pressable key={l.path} style={[s.row, i > 0 && s.sep]} onPress={() => openWeb(l.path, l.label)}>
            <Ionicons name={l.icon} size={20} color={C.gold} />
            <Text style={[s.label, { flex: 1 }]} numberOfLines={1}>{t(l.label)}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>
        ))}
      </Card>

      <Text style={s.h2}>{t("Aide")}</Text>
      <Card style={{ padding: 0 }}>
        <Pressable style={s.row} onPress={() => openWeb("/contact", t("Aide & support client"))} accessibilityRole="button">
          <Ionicons name="headset-outline" size={20} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>{t("Aide & support client")}</Text>
            <Text style={s.hint}>{t("Nous écrire / FAQ")}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
      </Card>

      <Text style={s.h2}>{t("À propos")}</Text>
      <Card style={{ padding: 0 }}>
        <Pressable style={s.row} onPress={() => openWeb("/", "Aliko Event")}>
          <Ionicons name="globe-outline" size={20} color={C.gold} />
          <Text style={[s.label, { flex: 1 }]}>{t("Ouvrir le site Aliko Event")}</Text>
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
        <View style={[s.row, s.sep]}>
          <Ionicons name="information-circle-outline" size={20} color={C.gold} />
          <Text style={[s.label, { flex: 1 }]}>{t("Version de l'application")}</Text>
          <Text style={s.hint}>{version}</Text>
        </View>
      </Card>
      <Text style={s.foot}>Aliko Event · Build by Sao Tech Agency</Text>
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  h2: { color: C.text, fontFamily: H.bold, fontSize: 15, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  sep: { borderTopWidth: 1, borderTopColor: C.border },
  label: { color: C.text, fontFamily: F.regular, fontSize: 14 },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 1 },
  foot: { color: C.muted, fontFamily: F.regular, fontSize: 11, textAlign: "center", marginTop: 8 },
}));
