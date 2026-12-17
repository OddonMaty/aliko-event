import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { api, API_URL, setToken } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { C, useTheme } from "../lib/theme";

export default function Login() {
  useTheme();
  const { t, adoptAccountLang } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ token: string; user: { lang: string } }>("/api/v1/auth/login", { method: "POST", body: { email, password }, auth: false });
      await setToken(r.token);
      adoptAccountLang(r.user.lang);
      router.replace("/(tabs)");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Erreur"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.wrap}>
      <View style={s.seal}><Text style={s.sealT}>AE</Text></View>
      <Text style={s.title}>Aliko Event</Text>
      <Text style={s.sub}>{t("Connectez-vous pour gérer vos invitations.")}</Text>
      <TextInput style={s.input} placeholder="Email" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder={t("Mot de passe")} placeholderTextColor={C.muted} secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      {!!error && <Text style={s.err}>{error}</Text>}
      <Pressable style={[s.btn, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy || !email || !password}>
        {busy ? <ActivityIndicator color={C.bg} /> : <Text style={s.btnT}>{t("Se connecter")}</Text>}
      </Pressable>
      <Pressable onPress={() => Linking.openURL(`${API_URL}/inscription`)}>
        <Text style={s.link}>{t("Pas de compte ?")} {t("Créer un compte")}</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: "center", gap: 12 },
  seal: { alignSelf: "center", width: 72, height: 72, borderRadius: 36, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  sealT: { color: C.bg, fontSize: 26, fontWeight: "800" },
  title: { color: C.text, fontSize: 26, fontWeight: "700", textAlign: "center" },
  sub: { color: C.muted, textAlign: "center", marginBottom: 12 },
  input: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 12, padding: 12, color: C.text },
  btn: { backgroundColor: C.gold, borderRadius: 12, padding: 12, alignItems: "center" },
  btnT: { color: C.bg, fontWeight: "700" },
  err: { color: C.bad },
  link: { color: C.gold, textAlign: "center", marginTop: 8 },
}));
