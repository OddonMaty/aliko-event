import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, setToken } from "../lib/api";
import { clearMeCache } from "../lib/data";
import { F, H } from "../lib/fonts";
import { useI18n } from "../lib/i18n";
import { LogoCompact } from "../lib/logo";
import { FadeIn, haptic, Tap, useShake } from "../lib/motion";
import { enterApp } from "../lib/session";
import { C, R, themed, useTheme } from "../lib/theme";

const WAIT = 45;
const mask = (e: string) => {
  const [u, d] = e.split("@");
  return d ? `${u.slice(0, 1)}•••@${d}` : e;
};

// Vérification du compte (maquette) : code à 6 chiffres reçu par e-mail, renvoi après 45 s.
export default function Verification() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { t, adoptAccountLang } = useI18n();
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(WAIT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const input = useRef<TextInput>(null);
  const { style: shakeStyle, shake } = useShake();

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  async function submit(value = code) {
    if (value.length !== 6 || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await api<{ token: string; user: { lang: string } }>("/api/v1/auth/code/verify", { method: "POST", body: { email, code: value }, auth: false });
      await setToken(r.token);
      haptic.success();
      clearMeCache();
      adoptAccountLang(r.user.lang);
      enterApp();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Erreur"));
      setCode("");
      shake();
    } finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await api("/api/v1/auth/code/request", { method: "POST", body: { email }, auth: false });
      setLeft(WAIT);
      setCode("");
      setInfo(t("Un nouveau code vient d'être envoyé."));
    } catch (e) { setError(e instanceof Error ? e.message : t("Erreur")); }
    finally { setBusy(false); }
  }

  const mm = `00:${String(Math.max(left, 0)).padStart(2, "0")}`;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.back} accessibilityRole="button" accessibilityLabel={t("Retour")}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </Pressable>
        <View style={s.brand}><LogoCompact height={26} /></View>
        <View style={s.back} />
      </View>

      <FadeIn style={s.body}>
        <View style={s.lock}><Ionicons name="lock-closed" size={30} color={C.primary} /></View>
        <Text style={s.h1}>{t("Vérifiez votre compte")}</Text>
        <Text style={s.lead}>
          {t("Nous avons envoyé un code à 6 chiffres à")} {mask(email)}{" "}
          <Text style={s.edit} onPress={() => router.back()}>{t("Modifier")}</Text>
        </Text>

        <Animated.View style={shakeStyle}>
        <Pressable onPress={() => input.current?.focus()} style={s.boxes} accessibilityLabel={t("Code à 6 chiffres")}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={[s.box, (code.length === i || (i === 5 && code.length === 6)) && { borderColor: C.primary, borderWidth: 2 }]}>
              <Text style={s.digit}>{code[i] ?? ""}</Text>
            </View>
          ))}
          <TextInput
            ref={input}
            autoFocus
            value={code}
            onChangeText={(v) => { const d = v.replace(/\D/g, "").slice(0, 6); if (d.length > code.length) haptic.select(); setCode(d); setError(""); if (d.length === 6) submit(d); }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            style={s.hidden}
          />
        </Pressable>
        </Animated.View>

        {!!error && <Text style={s.error}>{error}</Text>}
        {!!info && !error && <Text style={s.info}>{info}</Text>}

        <Text style={s.small}>{left > 0 ? `${t("Renvoyer le code dans")} ` : ""}{left > 0 && <Text style={{ fontFamily: F.bold, color: C.text }}>{mm}</Text>}</Text>
        <Pressable onPress={resend} disabled={left > 0 || busy} accessibilityRole="button" style={{ opacity: left > 0 || busy ? 0.45 : 1, minHeight: 44, justifyContent: "center" }}>
          <Text style={s.link}>{t("Renvoyer par e-mail")}</Text>
        </Pressable>

        <Tap feel="commit" onPress={() => submit()} disabled={code.length !== 6 || busy} accessibilityRole="button" style={[s.primary, (code.length !== 6 || busy) && { opacity: 0.55 }]}>
          <Text style={s.primaryT}>{busy ? "…" : t("Valider et continuer")}</Text>
        </Tap>
      </FadeIn>

      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <Ionicons name="shield-checkmark-outline" size={16} color={C.muted} />
        <Text style={s.footT}>{t("Ne partagez jamais ce code.")}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.card },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  brand: { flex: 1, alignItems: "center" },
  body: { flex: 1, alignItems: "center", paddingHorizontal: 20, paddingTop: 48, gap: 10 },
  lock: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 24 },
  lead: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 22, textAlign: "center", paddingHorizontal: 10 },
  edit: { color: C.primary, fontFamily: F.bold, textDecorationLine: "underline" },
  boxes: { flexDirection: "row", gap: 10, marginVertical: 18 },
  box: { width: 48, height: 56, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  digit: { color: C.text, fontFamily: H.bold, fontSize: 24 },
  hidden: { position: "absolute", opacity: 0, width: 1, height: 1 },
  error: { color: C.bad, fontFamily: F.medium, fontSize: 13, textAlign: "center" },
  info: { color: C.primary, fontFamily: F.medium, fontSize: 13, textAlign: "center" },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  link: { color: C.primary, fontFamily: F.semibold, fontSize: 15 },
  primary: { alignSelf: "stretch", height: 54, borderRadius: R.btn, backgroundColor: C.primary, alignItems: "center", justifyContent: "center", marginTop: 14 },
  primaryT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 16 },
  foot: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingTop: 10 },
  footT: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
}));
