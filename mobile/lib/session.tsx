// Mode invité : l'app se parcourt sans compte (tous les services sont visibles), mais acheter, réserver ou créer demande un compte.
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { ComponentProps, ReactNode, useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";

import { getApiLang, getToken } from "./api";
import { AppHeader } from "./chrome";
import { F, H } from "./fonts";
import { Lang, makeT, useI18n } from "./i18n";
import { Tap } from "./motion";
import { C, R, themed, useTheme } from "./theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Écran où revenir après la connexion (p. ex. la fiche d'événement qu'on voulait acheter).
let returnTo: string | null = null;

/** Après une connexion réussie : on repart de l'accueil, puis on rouvre l'écran d'où venait la demande. */
export function enterApp() {
  const back = returnTo;
  returnTo = null;
  try { if (router.canDismiss()) router.dismissAll(); } catch { /* pile déjà à la racine */ }
  router.replace("/(tabs)");
  if (back) setTimeout(() => router.push(back as never), 50);
}

/** Vrai / faux selon la session ; null le temps de la lire. Relu à chaque affichage de l'écran. */
export function useSignedIn(): boolean | null {
  const [signed, setSigned] = useState<boolean | null>(null);
  useFocusEffect(useCallback(() => {
    let on = true;
    getToken().then((tok) => { if (on) setSigned(!!tok); }).catch(() => { if (on) setSigned(false); });
    return () => { on = false; };
  }, []));
  return signed;
}

/**
 * À appeler avant un achat, une réservation ou une création. Renvoie vrai si un compte est connecté ;
 * sinon propose de se connecter et renvoie faux (l'action ne doit alors pas continuer).
 * `back` : écran à rouvrir une fois connecté.
 */
export async function requireAccount(message: string, back?: string): Promise<boolean> {
  if (await getToken()) return true;
  const t = makeT(getApiLang() as Lang);
  Alert.alert(t("Compte requis"), t(message), [
    { text: t("Annuler"), style: "cancel" },
    { text: t("Se connecter"), onPress: () => { returnTo = back ?? null; router.push("/login"); } },
  ]);
  return false;
}

/** Onglet réservé aux comptes : les invités voient une invitation à se connecter à la place du contenu. */
export function AuthGate({ icon, title, text, extra, children }: { icon: IconName; title: string; text: string; extra?: ReactNode; children: ReactNode }) {
  useTheme();
  const { t } = useI18n();
  const signed = useSignedIn();
  if (signed === true) return <>{children}</>;
  if (signed === null) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={s.wall}>
        <View style={s.circle}><Ionicons name={icon} size={38} color={C.primary} /></View>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>{text}</Text>
        <Tap onPress={() => { returnTo = null; router.push("/login"); }} style={s.primary} accessibilityRole="button">
          <Text style={s.primaryT}>{t("Se connecter ou créer un compte")}</Text>
        </Tap>
        <Tap onPress={() => router.navigate("/(tabs)")} style={s.secondary} accessibilityRole="button">
          <Text style={s.secondaryT}>{t("Continuer à explorer")}</Text>
        </Tap>
        {extra}
      </ScrollView>
    </View>
  );
}

/** Bandeau de l'accueil pour les invités. */
export function GuestBanner() {
  useTheme();
  const { t } = useI18n();
  const signed = useSignedIn();
  if (signed !== false) return null;
  return (
    <Tap onPress={() => { returnTo = null; router.push("/login"); }} style={s.banner} accessibilityRole="button" accessibilityLabel={t("Se connecter")}>
      <Ionicons name="person-circle-outline" size={28} color={C.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.bannerT}>{t("Vous explorez sans compte")}</Text>
        <Text style={s.bannerS}>{t("Connectez-vous pour acheter, réserver et créer.")}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Tap>
  );
}

const s = themed(() => StyleSheet.create({
  wall: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  circle: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.card2, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  title: { color: C.text, fontFamily: H.extrabold, fontSize: 22, textAlign: "center" },
  text: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 22, textAlign: "center", marginBottom: 10 },
  primary: { alignSelf: "stretch", height: 52, borderRadius: R.btn, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  primaryT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 16 },
  secondary: { alignSelf: "stretch", height: 48, borderRadius: R.btn, alignItems: "center", justifyContent: "center" },
  secondaryT: { color: C.primary, fontFamily: F.semibold, fontSize: 15 },
  banner: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.primary },
  bannerT: { color: C.text, fontFamily: F.semibold, fontSize: 14 },
  bannerS: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
}));
