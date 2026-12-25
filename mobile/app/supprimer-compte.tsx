import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, clearToken } from "../lib/api";
import { clearMeCache } from "../lib/data";
import { F, H } from "../lib/fonts";
import { useI18n } from "../lib/i18n";
import { Button, Field } from "../lib/kit";
import { C, R, themed, useTheme } from "../lib/theme";
import { Card } from "../lib/ui";

// Suppression du compte (exigée par les stores) : mot de passe demandé, puis l'app revient à l'écran de connexion.
export default function SupprimerCompte() {
  useTheme();
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = () => {
    if (!password) return setError(t("Entrez votre mot de passe pour confirmer.", "Enter your password to confirm."));
    setError("");
    Alert.alert(t("Supprimer définitivement ?", "Delete permanently?"), t("Cette action ne peut pas être annulée.", "This cannot be undone."), [
      { text: t("Annuler", "Cancel"), style: "cancel" },
      { text: t("Supprimer mon compte", "Delete my account"), style: "destructive", onPress: run },
    ]);
  };

  const run = async () => {
    setBusy(true);
    try {
      await api("/api/v1/me/delete", { method: "POST", body: { password } });
      await clearToken();
      clearMeCache();
      Alert.alert(t("Compte supprimé", "Account deleted"), t("Vos données personnelles ont été effacées.", "Your personal data has been erased."));
      router.replace("/login");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Suppression impossible", "Could not delete"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View style={s.warn}>
        <Ionicons name="warning-outline" size={22} color={C.bad} />
        <Text style={s.warnText}>{t("La suppression est définitive. Vous ne pourrez plus vous connecter avec ce compte.", "Deletion is permanent. You will no longer be able to sign in with this account.")}</Text>
      </View>

      <Card>
        <Text style={s.h}>{t("Ce qui est supprimé", "What is deleted")}</Text>
        <Text style={s.p}>{t("Votre nom, votre e-mail et votre téléphone, vos invitations avec leurs invités, photos et réponses, vos brouillons, vos appareils enregistrés pour les notifications, vos rôles et vos coordonnées de versement. Vos demandes d'hôtel à venir sont annulées.", "Your name, email and phone, your invitations with their guests, photos and replies, your drafts, your devices registered for notifications, your roles and payout details. Your upcoming hotel requests are cancelled.")}</Text>
        <Text style={[s.h, { marginTop: 12 }]}>{t("Ce qui est conservé", "What is kept")}</Text>
        <Text style={s.p}>{t("Les reçus de paiement, billets et listes d'embarquement, sans votre nom ni votre e-mail, car la loi nous oblige à garder les traces comptables.", "Payment receipts, tickets and boarding lists, without your name or email, because the law requires us to keep accounting records.")}</Text>
        <Text style={[s.h, { marginTop: 12 }]}>{t("Avant de continuer", "Before you continue")}</Text>
        <Text style={s.p}>{t("Si vous organisez un événement à venir avec des billets vendus, ou s'il vous reste des ventes à recevoir, la suppression est refusée : écrivez-nous à info@alikoevent.com.", "If you organize an upcoming event with tickets sold, or have sales still to be paid out, deletion is refused: write to info@alikoevent.com.")}</Text>
      </Card>

      <Field label={t("Mot de passe", "Password")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" error={error} />
      <Button label={t("Supprimer mon compte", "Delete my account")} onPress={confirm} busy={busy} style={{ backgroundColor: C.bad }} />
      <Button label={t("Garder mon compte", "Keep my account")} variant="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    warn: { flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: "#FDECEA", borderRadius: R.card, padding: 14 },
    warnText: { flex: 1, color: C.bad, fontFamily: F.medium, fontSize: 14, lineHeight: 20 },
    h: { color: C.text, fontFamily: H.bold, fontSize: 15, marginBottom: 4 },
    p: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  }),
);
