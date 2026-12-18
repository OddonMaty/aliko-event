import { router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { api, API_URL, setToken } from "../lib/api";
import { clearMeCache, getConfig } from "../lib/data";
import { F } from "../lib/fonts";
import { useI18n } from "../lib/i18n";
import { AppText, Button, Chip, Field } from "../lib/kit";
import { C, themed, useTheme } from "../lib/theme";

type Auth = { token: string; user: { lang: string } };
type Mode = "login" | "register";
type Step = "password" | "code-email" | "code-verify";

// Accès au compte : connexion (mot de passe ou code par e-mail) et inscription.
export default function Login() {
  useTheme();
  const { t, adoptAccountLang } = useI18n();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<Step>("password");
  const [emailCode, setEmailCode] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => { getConfig().then((c) => setEmailCode(!!c.features.emailCode)); }, []);

  function switchMode(m: Mode) { setMode(m); setStep("password"); setError(""); setInfo(""); }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : t("Erreur")); }
    finally { setBusy(false); }
  }

  async function done(r: Auth, keepLang = false) {
    await setToken(r.token);
    clearMeCache();
    if (!keepLang) adoptAccountLang(r.user.lang);
    router.replace("/(tabs)");
  }

  const submitPassword = () => run(async () => {
    await done(await api<Auth>("/api/v1/auth/login", { method: "POST", body: { email, password }, auth: false }));
  });
  const submitRegister = () => run(async () => {
    await done(await api<Auth>("/api/v1/auth/register", { method: "POST", body: { name, email, phone, password }, auth: false }), true);
  });
  const sendCode = () => run(async () => {
    await api("/api/v1/auth/code/request", { method: "POST", body: { email }, auth: false });
    setCode("");
    setInfo(t("Si un compte existe avec cet e-mail, un code à 6 chiffres vient d'être envoyé."));
    setStep("code-verify");
  });
  const verifyCode = () => run(async () => {
    await done(await api<Auth>("/api/v1/auth/code/verify", { method: "POST", body: { email, code }, auth: false }));
  });

  const canPassword = !!email && !!password;
  const canRegister = name.trim().length >= 2 && !!email && password.length >= 8;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.seal}><AppText variant="title" color={C.onPrimary}>AE</AppText></View>
        <AppText variant="title" style={{ textAlign: "center" }}>Aliko Event</AppText>
        <AppText variant="body" muted style={{ textAlign: "center", marginBottom: 6 }}>
          {mode === "login" ? t("Connectez-vous pour retrouver vos invitations, billets et réservations.") : t("Créez votre compte en une minute.")}
        </AppText>

        <View style={s.seg}>
          <Chip label={t("Connexion")} selected={mode === "login"} onPress={() => switchMode("login")} />
          <Chip label={t("Inscription")} selected={mode === "register"} onPress={() => switchMode("register")} />
        </View>

        {mode === "register" && (
          <>
            <Field label={t("Nom complet")} value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
            <Field label={t("E-mail")} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label={t("Téléphone (facultatif)")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
            <Field label={t("Mot de passe")} hint={t("8 caractères minimum")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={() => canRegister && submitRegister()} />
            <Button label={t("Créer mon compte")} onPress={submitRegister} busy={busy} disabled={!canRegister} />
          </>
        )}

        {mode === "login" && step === "password" && (
          <>
            <Field label={t("E-mail")} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Field label={t("Mot de passe")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={() => canPassword && submitPassword()} />
            <Button label={t("Se connecter")} onPress={submitPassword} busy={busy} disabled={!canPassword} />
            {emailCode && <Button label={t("Recevoir un code par e-mail")} variant="secondary" onPress={() => { setStep("code-email"); setError(""); }} />}
            <Pressable onPress={() => Linking.openURL(`${API_URL}/mot-de-passe-oublie`)} accessibilityRole="link" style={s.linkBox}>
              <AppText variant="label" color={C.primary}>{t("Mot de passe oublié ?")}</AppText>
            </Pressable>
          </>
        )}

        {mode === "login" && step === "code-email" && (
          <>
            <Field label={t("E-mail")} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" hint={t("Nous vous envoyons un code à 6 chiffres, valable 10 minutes.")} />
            <Button label={t("Envoyer le code")} onPress={sendCode} busy={busy} disabled={!email} />
            <Button label={t("Utiliser mon mot de passe")} variant="ghost" onPress={() => { setStep("password"); setError(""); }} />
          </>
        )}

        {mode === "login" && step === "code-verify" && (
          <>
            {!!info && <AppText variant="small" muted>{info}</AppText>}
            <Field label={t("Code à 6 chiffres")} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} style={{ letterSpacing: 8, fontFamily: F.bold, fontSize: 22, textAlign: "center" }} onSubmitEditing={() => code.length === 6 && verifyCode()} />
            <Button label={t("Valider")} onPress={verifyCode} busy={busy} disabled={code.length !== 6} />
            <Button label={t("Renvoyer le code")} variant="ghost" onPress={sendCode} disabled={busy} />
          </>
        )}

        {!!error && <AppText variant="small" color={C.bad}>{error}</AppText>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flexGrow: 1, padding: 24, justifyContent: "center", gap: 14 },
  seal: { alignSelf: "center", width: 72, height: 72, borderRadius: 36, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  seg: { flexDirection: "row", gap: 8, justifyContent: "center" },
  linkBox: { minHeight: 44, alignItems: "center", justifyContent: "center" },
}));
