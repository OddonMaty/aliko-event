import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, API_URL, ApiError, setGuestChosen, setToken } from "../lib/api";
import { clearMeCache, getConfig } from "../lib/data";
import { F, H } from "../lib/fonts";
import { LANGS, useI18n } from "../lib/i18n";
import { LogoFull } from "../lib/logo";
import { D, FadeIn, haptic, Tap, useShake } from "../lib/motion";
import { enterApp } from "../lib/session";
import { C, R, themed, useTheme } from "../lib/theme";

type Auth = { token: string; user: { lang: string } };
type Mode = "login" | "register";

// Connexion / inscription (maquette) : onglets, e-mail, mot de passe, code par e-mail, conditions, langue.
export default function Login() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { t, lang, setLang, adoptAccountLang } = useI18n();
  const [mode, setMode] = useState<Mode>("login");
  const [emailCode, setEmailCode] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { style: shakeStyle, shake } = useShake();

  useEffect(() => { getConfig().then((c) => setEmailCode(!!c.features.emailCode)); }, []);

  function switchMode(m: Mode) { if (m !== mode) haptic.select(); setMode(m); setError(""); }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await fn(); }
    catch (e) {
      if (e instanceof ApiError && e.code === "email_not_verified") { goVerify(); return; }
      setError(e instanceof Error ? e.message : t("Erreur"));
      shake();
    }
    finally { setBusy(false); }
  }

  const goVerify = () => router.push({ pathname: "/verification", params: { email: email.trim().toLowerCase() } });

  async function done(r: Auth, keepLang = false) {
    await setToken(r.token);
    haptic.success();
    clearMeCache();
    if (!keepLang) adoptAccountLang(r.user.lang);
    enterApp();
  }

  // Mode invité : si la connexion a été ouverte depuis l'app, on y retourne ; sinon on entre sans compte.
  async function continueAsGuest() {
    if (router.canGoBack()) { router.back(); return; }
    await setGuestChosen();
    router.replace("/(tabs)");
  }

  const submitLogin = () => run(async () => {
    await done(await api<Auth>("/api/v1/auth/login", { method: "POST", body: { email, password }, auth: false }));
  });
  const submitRegister = () => run(async () => {
    const r = await api<Auth & { verify?: boolean }>("/api/v1/auth/register", { method: "POST", body: { name, email, phone, password }, auth: false });
    if (r.verify) { goVerify(); return; }
    await done(r, true);
  });
  const requestCode = () => run(async () => {
    if (!emailCode) throw new Error(t("L'envoi de codes par e-mail n'est pas encore activé. Utilisez votre mot de passe."));
    await api("/api/v1/auth/code/request", { method: "POST", body: { email }, auth: false });
    goVerify();
  });

  const canLogin = !!email && !!password;
  const canRegister = name.trim().length >= 2 && !!email && password.length >= 8;
  const pwdInput = (
    <View style={s.field}>
      <Ionicons name="lock-closed-outline" size={20} color={C.muted} />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!show}
        autoCapitalize="none"
        placeholder={mode === "register" ? t("8 caractères minimum") : "••••••••"}
        placeholderTextColor={C.muted}
        accessibilityLabel={t("Mot de passe")}
        style={s.input}
        onSubmitEditing={() => (mode === "login" ? canLogin && submitLogin() : canRegister && submitRegister())}
      />
      <Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityRole="button" accessibilityLabel={show ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}>
        <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={22} color={C.muted} />
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 28 }]} keyboardShouldPersistTaps="handled">
        <FadeIn y={18} duration={D.long} style={{ gap: 10 }}>
          <View style={s.brandRow}>
            <LogoFull height={84} />
          </View>
          <Text style={s.lead}>{t("Un seul compte pour vos invitations, événements, hôtels et trajets.")}</Text>
        </FadeIn>

        <FadeIn delay={120}>
        <View style={s.seg}>
          {(["login", "register"] as Mode[]).map((m) => (
            <Pressable key={m} onPress={() => switchMode(m)} style={[s.segItem, mode === m && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
              <Text style={[s.segT, mode === m && { color: C.onPrimary, fontFamily: F.bold }]}>{m === "login" ? t("Se connecter") : t("Créer un compte")}</Text>
            </Pressable>
          ))}
        </View>
        </FadeIn>

        <FadeIn delay={220} style={{ gap: 10 }}>
        {mode === "register" && (
          <FadeIn y={8} duration={D.short} style={{ gap: 10 }}>
            <Text style={s.label}>{t("Nom complet")}</Text>
            <View style={s.field}>
              <Ionicons name="person-outline" size={20} color={C.muted} />
              <TextInput value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" placeholder="Jean Mukamba" placeholderTextColor={C.muted} style={s.input} accessibilityLabel={t("Nom complet")} />
            </View>
          </FadeIn>
        )}

        <Text style={s.label}>{t("E-mail")}</Text>
        <View style={s.field}>
          <Ionicons name="mail-outline" size={20} color={C.muted} />
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="email@domaine.com" placeholderTextColor={C.muted} style={s.input} accessibilityLabel={t("E-mail")} />
        </View>

        {mode === "register" && (
          <FadeIn y={8} duration={D.short} style={{ gap: 10 }}>
            <Text style={s.label}>{t("Téléphone (facultatif)")}</Text>
            <View style={s.field}>
              <Ionicons name="call-outline" size={20} color={C.muted} />
              <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" placeholder="+243…" placeholderTextColor={C.muted} style={s.input} accessibilityLabel={t("Téléphone (facultatif)")} />
            </View>
          </FadeIn>
        )}

        <View style={s.labelRow}>
          <Text style={s.label}>{t("Mot de passe")}</Text>
          {mode === "login" && (
            <Pressable onPress={() => Linking.openURL(`${API_URL}/mot-de-passe-oublie`)} hitSlop={8} accessibilityRole="link">
              <Text style={s.link}>{t("Mot de passe oublié ?")}</Text>
            </Pressable>
          )}
        </View>
        {pwdInput}

        {!!error && <Animated.View style={shakeStyle}><Text style={s.error}>{error}</Text></Animated.View>}

        <Tap
          feel="commit"
          onPress={mode === "login" ? submitLogin : submitRegister}
          disabled={busy || (mode === "login" ? !canLogin : !canRegister)}
          accessibilityRole="button"
          style={[s.primary, (busy || (mode === "login" ? !canLogin : !canRegister)) && { opacity: 0.55 }]}
        >
          <Text style={s.primaryT}>{busy ? "…" : mode === "login" ? t("Se connecter") : t("Créer mon compte")}</Text>
          {!busy && <Ionicons name="arrow-forward" size={18} color={C.onPrimary} />}
        </Tap>

        {mode === "login" && (
          <Pressable onPress={requestCode} disabled={busy || !email} accessibilityRole="button" style={[s.secondary, (busy || !email) && { opacity: 0.55 }]}>
            <Text style={s.secondaryT}>{t("Recevoir un code par e-mail")}</Text>
          </Pressable>
        )}
        {mode === "login" && !email && <Text style={s.hint}>{t("Saisissez votre e-mail pour recevoir un code à 6 chiffres.")}</Text>}
        <Pressable onPress={continueAsGuest} disabled={busy} accessibilityRole="button" style={s.guest}>
          <Text style={s.guestT}>{t("Continuer sans compte")}</Text>
        </Pressable>
        <Text style={s.hint}>{t("Vous pourrez tout découvrir. Un compte sera demandé pour acheter, réserver ou créer.")}</Text>
        </FadeIn>
      </ScrollView>

      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <Text style={s.terms}>
          {t("En continuant, vous acceptez les")}{" "}
          <Text style={s.under} onPress={() => Linking.openURL(`${API_URL}/cgu`)}>{t("conditions d'utilisation")}</Text>{" "}
          {t("et la")}{" "}
          <Text style={s.under} onPress={() => Linking.openURL(`${API_URL}/confidentialite`)}>{t("politique de confidentialité")}</Text>.
        </Text>
        <View style={s.langs}>
          {LANGS.map((l) => (
            <Pressable key={l.id} onPress={() => setLang(l.id)} style={[s.lang, lang === l.id && { backgroundColor: C.primary }]} accessibilityRole="button" accessibilityLabel={l.label} accessibilityState={{ selected: lang === l.id }}>
              <Text style={[s.langT, lang === l.id && { color: C.onPrimary, fontFamily: F.bold }]}>{l.id.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
  brandRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  lead: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 12, paddingHorizontal: 8 },
  seg: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.card2, marginBottom: 8 },
  segItem: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 15 },
  label: { color: C.text, fontFamily: F.medium, fontSize: 14, marginTop: 6 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  link: { color: C.primary, fontFamily: F.medium, fontSize: 14 },
  field: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: 14 },
  input: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 16, paddingVertical: 0 },
  error: { color: C.bad, fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  primary: { height: 54, borderRadius: R.btn, backgroundColor: C.primary, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", marginTop: 10 },
  primaryT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 16 },
  secondary: { height: 50, borderRadius: R.btn, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  secondaryT: { color: C.primary, fontFamily: F.bold, fontSize: 15 },
  guest: { height: 48, alignItems: "center", justifyContent: "center", marginTop: 6 },
  guestT: { color: C.text, fontFamily: F.semibold, fontSize: 15, textDecorationLine: "underline" },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 12, textAlign: "center" },
  foot: { borderTopWidth: 1, borderTopColor: C.border, paddingTop: 14, paddingHorizontal: 20, gap: 12, alignItems: "center", backgroundColor: C.bg },
  terms: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 19, textAlign: "center" },
  under: { color: C.primary, textDecorationLine: "underline" },
  langs: { flexDirection: "row", gap: 6 },
  lang: { minWidth: 56, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  langT: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
}));
