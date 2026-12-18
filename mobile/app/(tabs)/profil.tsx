import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { ComponentProps } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { clearToken } from "../../lib/api";
import { clearMeCache, openWeb, useInvitations, useMe, useMyTickets } from "../../lib/data";
import { F } from "../../lib/fonts";
import { LANGS, useI18n } from "../../lib/i18n";
import { AppText, Badge, Card } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";
import { ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];

const ROLE_LABEL: Record<string, string> = {
  organizer: "Organisateur",
  hotelier: "Hôtelier",
  transport_company: "Compagnie de transport",
  boarding_agent: "Agent d'embarquement",
  admin: "Administrateur",
};

// Profil : mon compte, mes rôles, mon activité, langue et paramètres, déconnexion.
export default function Profil() {
  useTheme();
  const { t, lang } = useI18n();
  const me = useMe();
  const { items, refreshing, refresh } = useInvitations();
  const { items: tickets } = useMyTickets();
  const list = items ?? [];
  const guests = list.reduce((n, i) => n + i.guestCount, 0);
  const rsvps = list.reduce((n, i) => n + i.rsvpCount, 0);
  const langLabel = LANGS.find((l) => l.id === lang)?.label ?? "";

  function logout() {
    Alert.alert(t("Déconnexion"), t("Voulez-vous vous déconnecter ?"), [
      { text: t("Annuler"), style: "cancel" },
      { text: t("Se déconnecter"), style: "destructive", onPress: async () => { await clearToken(); clearMeCache(); router.replace("/login"); } },
    ]);
  }

  const Row = ({ icon, label, value, onPress, danger }: { icon: IconName; label: string; value?: string; onPress: () => void; danger?: boolean }) => (
    <Pressable style={s.row} onPress={onPress} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={danger ? C.bad : C.primary} />
      <AppText variant="body" style={{ flex: 1 }} color={danger ? C.bad : undefined} numberOfLines={1}>{label}</AppText>
      {!!value && <AppText variant="label" color={C.primary}>{value}</AppText>}
      {!danger && <Ionicons name="chevron-forward" size={18} color={C.muted} />}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title={t("Profil")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 14 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.primary} />}>
        <Card style={{ gap: 10 }}>
          <View style={s.top}>
            <View style={s.avatar}><AppText variant="heading" color={C.onPrimary}>{(me?.name ?? "?").slice(0, 1).toUpperCase()}</AppText></View>
            <View style={{ flex: 1 }}>
              <AppText variant="heading" numberOfLines={1}>{me?.name ?? ""}</AppText>
              <AppText variant="small" muted numberOfLines={1}>{me?.email ?? ""}</AppText>
            </View>
          </View>
          {!!me?.roles.length && (
            <View style={s.roles}>{me.roles.map((r) => <Badge key={r} label={t(ROLE_LABEL[r] ?? r)} tone="ok" />)}</View>
          )}
        </Card>

        <View style={s.stats}>
          <Stat value={list.length} label={t("Invitations")} />
          <Stat value={guests} label={t("Invités")} />
          <Stat value={rsvps} label={t("Réponses")} />
          <Stat value={tickets?.length ?? 0} label={t("Billets")} />
        </View>

        <Card style={{ padding: 0 }}>
          <Row icon="language-outline" label={t("Langue")} value={langLabel} onPress={() => router.push("/reglages")} />
          <View style={s.sep}><Row icon="settings-outline" label={t("Paramètres")} onPress={() => router.push("/reglages")} /></View>
          <View style={s.sep}><Row icon="calendar-outline" label={t("Mes événements et ventes de billets")} onPress={() => openWeb("/organisateur", t("Espace organisateur"))} /></View>
        </Card>

        <Card style={{ padding: 0 }}>
          <Row icon="log-out-outline" label={t("Se déconnecter")} onPress={logout} danger />
        </Card>
        <AppText variant="small" muted style={{ textAlign: "center" }}>Aliko Event · Build by Sao Tech Agency</AppText>
      </ScrollView>
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={s.stat}>
      <AppText variant="heading" color={C.primary}>{String(value)}</AppText>
      <AppText variant="small" muted numberOfLines={1}>{label}</AppText>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  roles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: R.card, paddingVertical: 10, alignItems: "center", borderWidth: 1, borderColor: C.border },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 14 },
  sep: { borderTopWidth: 1, borderTopColor: C.border },
}));
