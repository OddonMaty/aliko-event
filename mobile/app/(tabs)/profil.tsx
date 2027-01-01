import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps, useState } from "react";
import { Alert, Linking, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { api, API_URL, clearToken } from "../../lib/api";
import { Avatar, AppHeader } from "../../lib/chrome";
import { clearMeCache, Me, updateMe, useInvitations, useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { C, R, themed, useTheme } from "../../lib/theme";
import { AuthGate } from "../../lib/session";

type IconName = ComponentProps<typeof Ionicons>["name"];

const ROLE_LABEL: Record<string, string> = {
  organizer: "Organisateur",
  hotelier: "Hôtelier",
  transport_company: "Compagnie de transport",
  boarding_agent: "Agent d'embarquement",
  admin: "Administrateur",
};

// Profil (maquette) : carte du compte, changer de mode, liste de réglages avec pastilles, déconnexion.
function ProfilInner() {
  useTheme();
  const { t } = useI18n();
  const me = useMe();
  const { refresh, refreshing } = useInvitations();
  const [mode, setMode] = useState<"organizer" | "partner">("organizer");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  function logout() {
    Alert.alert(t("Déconnexion"), t("Voulez-vous vous déconnecter ?"), [
      { text: t("Annuler"), style: "cancel" },
      { text: t("Se déconnecter"), style: "destructive", onPress: async () => { await clearToken(); clearMeCache(); router.replace("/login"); } },
    ]);
  }
  const soon = (title: string) => Alert.alert(title, t("Cette fonction arrive bientôt dans l'application."));

  async function saveName() {
    const name = draft.trim();
    if (name.length < 2) return;
    setBusy(true);
    try {
      const r = await api<{ user: Me }>("/api/v1/me", { method: "PATCH", body: { name } });
      updateMe({ ...me!, ...r.user });
      setEditing(false);
    } catch (e) { Alert.alert(t("Erreur"), e instanceof Error ? e.message : t("Erreur")); }
    finally { setBusy(false); }
  }

  const rows: { icon: IconName; title: string; sub: string; go?: () => void; soon?: boolean }[] = [
    { icon: "heart-outline", title: t("Mes favoris"), sub: t("Hôtels et événements enregistrés"), go: () => router.push("/favoris") },
    { icon: "receipt-outline", title: t("Historique des paiements & reçus"), sub: t("Consultez vos transactions"), go: () => soon(t("Historique des paiements")), soon: true },
    { icon: "wallet-outline", title: t("Moyens de paiement favoris"), sub: "M-Pesa, Airtel, Orange", go: () => soon(t("Moyens de paiement")), soon: true },
    { icon: "id-card-outline", title: t("Documents de voyage"), sub: t("Pièces d'identité et justificatifs"), go: () => soon(t("Documents de voyage")), soon: true },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.primary} />}>
        <View style={[s.card, { alignItems: "center", gap: 6, paddingVertical: 24 }]}>
          <View>
            <Avatar name={me?.name} size={92} />
            {me?.verified && <View style={s.check}><Ionicons name="checkmark" size={16} color={C.onPrimary} /></View>}
          </View>
          <Text style={s.name} numberOfLines={2}>{me?.name ?? ""}</Text>
          <Text style={s.email} numberOfLines={1}>{me?.email ?? ""}</Text>
          <View style={s.badges}>
            {me?.verified && (
              <View style={s.verified}>
                <Ionicons name="checkmark-circle-outline" size={16} color={C.primary} />
                <Text style={s.verifiedT}>{t("Compte vérifié")}</Text>
              </View>
            )}
            <Pressable onPress={() => { setDraft(me?.name ?? ""); setEditing(true); }} hitSlop={8} accessibilityRole="button">
              <Text style={s.edit}>{t("Modifier")}</Text>
            </Pressable>
          </View>
          {!!me?.roles.length && <Text style={s.roles}>{me.roles.map((r) => t(ROLE_LABEL[r] ?? r)).join(" · ")}</Text>}
        </View>

        <View style={s.card}>
          <View style={s.modeHead}>
            <Text style={s.modeT}>{t("Changer de mode")}</Text>
            <Ionicons name="swap-horizontal" size={20} color={C.primary} />
          </View>
          <View style={s.seg}>
            {([["organizer", t("Mode organisateur")], ["partner", t("Espace partenaire")]] as const).map(([id, label]) => (
              <Pressable key={id} onPress={() => setMode(id)} style={[s.segItem, mode === id && { backgroundColor: C.primary }]} accessibilityRole="tab" accessibilityState={{ selected: mode === id }}>
                <Text style={[s.segT, mode === id && { color: C.onPrimary, fontFamily: F.bold }]} numberOfLines={1}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {mode === "organizer" ? (
            <View style={{ gap: 4, marginTop: 6 }}>
              <Pressable onPress={() => router.push("/(tabs)/creer")} style={s.modeRow} accessibilityRole="button">
                <Ionicons name="calendar-outline" size={20} color={C.primary} />
                <Text style={s.modeRowT}>{t("Mes événements et ventes de billets")}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
              <Pressable onPress={() => router.navigate("/mes-invitations")} style={s.modeRow} accessibilityRole="button">
                <Ionicons name="mail-outline" size={20} color={C.primary} />
                <Text style={s.modeRowT}>{t("Mes invitations")}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 8, marginTop: 8 }}>
              <Text style={s.small}>{t("Hôtels, compagnies de transport, organisateurs professionnels : gérez votre activité depuis votre espace partenaire.")}</Text>
              <Pressable onPress={() => Linking.openURL(`${API_URL}/partenaires`)} style={s.modeRow} accessibilityRole="link">
                <Ionicons name="business-outline" size={20} color={C.primary} />
                <Text style={s.modeRowT}>{t("Devenir partenaire")}</Text>
                <Ionicons name="open-outline" size={18} color={C.muted} />
              </Pressable>
            </View>
          )}
        </View>

        <View style={[s.card, { padding: 0, overflow: "hidden" }]}>
          {rows.map((r, i) => (
            <Pressable key={r.title} onPress={r.go} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]} accessibilityRole="button">
              <View style={s.rowIcon}><Ionicons name={r.icon} size={22} color={C.primary} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.rowT}>{r.title}</Text>
                <Text style={s.rowS}>{r.sub}</Text>
              </View>
              {r.soon ? <Text style={s.soon}>{t("Bientôt")}</Text> : <Ionicons name="chevron-forward" size={20} color={C.muted} />}
            </Pressable>
          ))}
        </View>

        <Pressable onPress={logout} style={s.logout} accessibilityRole="button">
          <Ionicons name="log-out-outline" size={20} color={C.bad} />
          <Text style={s.logoutT}>{t("Se déconnecter")}</Text>
        </Pressable>
        <Pressable onPress={() => router.push("/supprimer-compte")} style={s.delete} accessibilityRole="button">
          <Ionicons name="trash-outline" size={18} color={C.bad} />
          <Text style={s.deleteT}>{t("Supprimer mon compte")}</Text>
        </Pressable>
        <Text style={s.foot}>Aliko Event · Build by Sao Tech Agency</Text>
      </ScrollView>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={s.backdrop}>
          <View style={s.dialog}>
            <Text style={s.dialogT}>{t("Modifier mon nom")}</Text>
            <TextInput value={draft} onChangeText={setDraft} autoFocus autoCapitalize="words" style={s.dialogInput} accessibilityLabel={t("Nom complet")} placeholderTextColor={C.muted} />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable onPress={() => setEditing(false)} style={[s.dialogBtn, { backgroundColor: C.card2 }]} accessibilityRole="button"><Text style={[s.dialogBtnT, { color: C.primary }]}>{t("Annuler")}</Text></Pressable>
              <Pressable onPress={saveName} disabled={busy || draft.trim().length < 2} style={[s.dialogBtn, { backgroundColor: C.primary, opacity: busy || draft.trim().length < 2 ? 0.55 : 1 }]} accessibilityRole="button"><Text style={[s.dialogBtnT, { color: C.onPrimary }]}>{busy ? "…" : t("Enregistrer")}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 24, padding: 18, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  check: { position: "absolute", right: -2, bottom: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: C.primary, borderWidth: 2, borderColor: C.card, alignItems: "center", justifyContent: "center" },
  name: { color: C.text, fontFamily: H.extrabold, fontSize: 24, textAlign: "center", marginTop: 8 },
  email: { color: C.muted, fontFamily: F.regular, fontSize: 14 },
  badges: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 6 },
  verified: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.card2 },
  verifiedT: { color: C.primary, fontFamily: F.medium, fontSize: 13 },
  edit: { color: C.primary, fontFamily: F.bold, fontSize: 15 },
  roles: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 4 },
  modeHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  modeT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  seg: { flexDirection: "row", padding: 5, borderRadius: 16, backgroundColor: C.bg },
  segItem: { flex: 1, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  segT: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
  modeRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  modeRowT: { flex: 1, color: C.text, fontFamily: F.medium, fontSize: 15 },
  small: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 72 },
  rowIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 15, lineHeight: 20 },
  rowS: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  soon: { color: C.primary, fontFamily: F.semibold, fontSize: 12, backgroundColor: C.card2, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, overflow: "hidden" },
  logout: { height: 54, borderRadius: R.btn, borderWidth: 1.5, borderColor: C.bad, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  logoutT: { color: C.bad, fontFamily: F.bold, fontSize: 15 },
  delete: { height: 46, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  deleteT: { color: C.bad, fontFamily: F.medium, fontSize: 14 },
  foot: { color: C.muted, fontFamily: F.regular, fontSize: 12, textAlign: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "center", padding: 24 },
  dialog: { backgroundColor: C.card, borderRadius: 24, padding: 20, gap: 14 },
  dialogT: { color: C.text, fontFamily: H.bold, fontSize: 18 },
  dialogInput: { height: 52, borderRadius: 14, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, color: C.text, fontFamily: F.regular, fontSize: 16, backgroundColor: C.bg },
  dialogBtn: { flex: 1, height: 50, borderRadius: R.btn, alignItems: "center", justifyContent: "center" },
  dialogBtnT: { fontFamily: F.bold, fontSize: 15 },
}));

/** Ligne « Mes favoris » affichée aux invités : les favoris sont gardés sur le téléphone, sans compte. */
function FavRow() {
  useTheme();
  const { t } = useI18n();
  return (
    <Pressable onPress={() => router.push("/favoris")} style={fav.row} accessibilityRole="button">
      <Ionicons name="heart-outline" size={22} color={C.primary} />
      <Text style={fav.t}>{t("Mes favoris")}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}
const fav = themed(() => StyleSheet.create({
  row: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14, padding: 16, borderRadius: R.card, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  t: { flex: 1, color: C.text, fontFamily: F.medium, fontSize: 15 },
}));

export default function Profil() {
  const { t } = useI18n();
  return (
    <AuthGate icon="person-circle-outline" title={t("Votre profil")} text={t("Connectez-vous pour gérer votre compte, vos modes organisateur et partenaire et vos informations.")} extra={<FavRow />}>
      <ProfilInner />
    </AuthGate>
  );
}
