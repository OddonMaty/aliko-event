import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { ComponentProps, useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api, STATUS_LABEL, usd } from "../../lib/api";
import { AppHeader } from "../../lib/chrome";
import { useCatalog, useInvitations, useMe } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { OrgEvent } from "../../lib/organizer";
import { C, R, themed, useTheme } from "../../lib/theme";
import { AuthGate } from "../../lib/session";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Créer (maquette) : « Que souhaitez-vous créer ? », deux grandes cartes, puis mes brouillons et éléments actifs.
function CreerInner() {
  useTheme();
  const { t } = useI18n();
  const { catalog } = useCatalog();
  const me = useMe();
  const isManager = !!me?.roles.some((r) => r === "admin" || r === "transport_company");
  const isHotelier = !!me?.roles.some((r) => r === "admin" || r === "hotelier");
  const canBoard = !!me?.roles.some((r) => r === "admin" || r === "transport_company" || r === "boarding_agent");
  const { items, refresh, refreshing } = useInvitations();
  const from = catalog ? Math.min(...catalog.categories.map((c) => c.prices.essentiel)) : 0;
  const list = (items ?? []).slice(0, 4);
  const [events, setEvents] = useState<OrgEvent[] | null>(null);
  const loadEvents = useCallback(() => {
    api<{ events: OrgEvent[] }>("/api/v1/organizer/events").then((r) => setEvents(r.events)).catch(() => setEvents((v) => v ?? []));
  }, []);
  useFocusEffect(useCallback(() => { loadEvents(); }, [loadEvents]));
  const evList = (events ?? []).slice(0, 4);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 18 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { refresh(); loadEvents(); }} tintColor={C.primary} />}>
        <View style={{ gap: 8 }}>
          <Text style={s.h1}>{t("Que souhaitez-vous créer ?")}</Text>
          <Text style={s.lead}>{t("Lancez vos invitations personnalisées ou vendez des billets pour vos événements.")}</Text>
        </View>

        <View style={s.card}>
          <View style={s.icon}><Ionicons name="mail-outline" size={26} color={C.primary} /></View>
          <View style={[s.tag, { backgroundColor: C.card2 }]}><Text style={[s.tagT, { color: C.primary }]}>{t("Privé & exclusif")}</Text></View>
          <Text style={s.cardT}>{t("Invitation numérique privée")}</Text>
          <Text style={s.cardS}>{t("Mariage, dot, anniversaire — lien unique + QR codes RSVP")}{from ? ` · ${t("dès")} ${usd(from)}` : ""}</Text>
          <Pressable onPress={() => router.push("/modeles")} style={s.primary} accessibilityRole="button">
            <Text style={s.primaryT}>{t("Choisir un modèle")}</Text>
            <Ionicons name="arrow-forward" size={18} color={C.onPrimary} />
          </Pressable>
        </View>

        <View style={s.card}>
          <View style={s.icon}><Ionicons name="ticket-outline" size={26} color={C.primary} /></View>
          <View style={[s.tag, { backgroundColor: C.card2 }]}><Text style={[s.tagT, { color: C.primary }]}>{t("Grand public")}</Text></View>
          <Text style={s.cardT}>{t("Événement public avec billetterie")}</Text>
          <Text style={s.cardS}>{t("Concert, festival — vendez vos billets en ligne et scannez à l'entrée")}</Text>
          <Pressable onPress={() => router.push("/organisateur/nouveau")} style={s.secondary} accessibilityRole="button">
            <Ionicons name="add" size={20} color={C.primary} />
            <Text style={s.secondaryT}>{t("Créer un événement")}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/scanner")} style={s.secondary} accessibilityRole="button">
            <Ionicons name="qr-code-outline" size={20} color={C.primary} />
            <Text style={s.secondaryT}>{t("Contrôler les entrées")}</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/organisateur/versements")} style={s.secondary} accessibilityRole="button">
            <Ionicons name="wallet-outline" size={20} color={C.primary} />
            <Text style={s.secondaryT}>{t("Mes versements")}</Text>
          </Pressable>
        </View>

        {isHotelier && (
          <View style={s.card}>
            <View style={s.icon}><Ionicons name="bed-outline" size={26} color={C.primary} /></View>
            <Text style={s.cardT}>{t("Hôtel", "Hotel")}</Text>
            <Text style={s.cardS}>{t("Confirmez les demandes de séjour, gérez vos chambres et tarifs, et vérifiez les bons à l'arrivée.", "Confirm stay requests, manage rooms and rates, and check vouchers on arrival.")}</Text>
            <Pressable onPress={() => router.push("/hotelier")} style={s.secondary} accessibilityRole="button">
              <Ionicons name="business-outline" size={20} color={C.primary} />
              <Text style={s.secondaryT}>{t("Mon hôtel", "My hotel")}</Text>
            </Pressable>
          </View>
        )}

        {canBoard && (
          <View style={s.card}>
            <View style={s.icon}><Ionicons name="boat-outline" size={26} color={C.primary} /></View>
            <Text style={s.cardT}>{t("Transport", "Transport")}</Text>
            <Text style={s.cardS}>{t("Gérez vos départs et contrôlez les billets de voyage à l'embarquement, même sans connexion.", "Manage your trips and check travel tickets at boarding, even offline.")}</Text>
            {isManager && (
              <Pressable onPress={() => router.push("/compagnie")} style={s.secondary} accessibilityRole="button">
                <Ionicons name="calendar-outline" size={20} color={C.primary} />
                <Text style={s.secondaryT}>{t("Mes départs", "My trips")}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => router.push("/embarquement")} style={s.secondary} accessibilityRole="button">
              <Ionicons name="qr-code-outline" size={20} color={C.primary} />
              <Text style={s.secondaryT}>{t("Contrôler l'embarquement", "Check boarding")}</Text>
            </Pressable>
          </View>
        )}

        <View style={s.head}>
          <Text style={s.h2} numberOfLines={1}>{t("Mes brouillons & éléments actifs")}</Text>
          <Pressable onPress={() => router.navigate("/mes-invitations")} hitSlop={8}><Text style={s.more}>{t("Voir tout")}</Text></Pressable>
        </View>
        {items && events && list.length === 0 && evList.length === 0 && <Text style={s.lead}>{t("Rien pour le moment. Choisissez un modèle pour créer votre première invitation.")}</Text>}
        {evList.map((e) => {
          const live = e.status === "published" && !e.cancelled;
          const label = e.cancelled ? t("Annulé") : e.status === "draft" ? t("Brouillon") : e.status === "published" ? `${e.sold} ${t("billet(s) vendu(s)")}` : t("Suspendu");
          return (
            <Pressable key={e.id} onPress={() => router.push(`/organisateur/${e.id}`)} style={s.row} accessibilityRole="button" accessibilityLabel={e.title}>
              <View style={[s.rowIcon, live && { backgroundColor: C.card2 }]}><Ionicons name="ticket-outline" size={22} color={live ? C.primary : C.muted} /></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.rowT} numberOfLines={1}>{e.title}</Text>
                <View style={s.status}>
                  <View style={[s.dot, { backgroundColor: live ? C.ok : e.cancelled ? C.bad : C.muted }]} />
                  <Text style={s.statusT} numberOfLines={1}>{label}</Text>
                </View>
              </View>
              <View style={s.manage}><Text style={s.manageT}>{t("Gérer")}</Text></View>
            </Pressable>
          );
        })}
        {list.map((i) => {
          const published = i.status === "published";
          const icon: IconName = published ? "mail" : "document-text-outline";
          const dot = published ? C.ok : i.status === "awaiting_payment" ? C.bad : C.muted;
          return (
            <Pressable key={i.id} onPress={() => router.push(i.status === "unpaid" ? `/editeur/${i.id}` : `/invitation/${i.id}`)} style={s.row} accessibilityRole="button" accessibilityLabel={i.title}>
              <View style={[s.rowIcon, published && { backgroundColor: C.card2 }]}><Ionicons name={icon} size={22} color={published ? C.primary : C.muted} /></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.rowT} numberOfLines={1}>{i.title || t("Sans titre")}</Text>
                <View style={s.status}>
                  <View style={[s.dot, { backgroundColor: dot }]} />
                  <Text style={s.statusT} numberOfLines={1}>{t(STATUS_LABEL[i.status] ?? i.status)}{published ? ` · ${i.rsvpCount} ${t("réponse(s)")}` : ""}</Text>
                </View>
              </View>
              <View style={s.manage}><Text style={s.manageT}>{t("Gérer")}</Text></View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h1: { color: C.text, fontFamily: H.extrabold, fontSize: 25, lineHeight: 32 },
  lead: { color: C.muted, fontFamily: F.regular, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: C.card, borderRadius: 24, padding: 20, gap: 10, shadowColor: "#111827", shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  tag: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99 },
  tagT: { fontFamily: F.semibold, fontSize: 13 },
  cardT: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  cardS: { color: C.muted, fontFamily: F.regular, fontSize: 14, lineHeight: 21 },
  primary: { height: 52, borderRadius: R.btn, backgroundColor: C.primary, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 15 },
  secondary: { height: 52, borderRadius: R.btn, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", marginTop: 4 },
  secondaryT: { color: C.primary, fontFamily: F.bold, fontSize: 15 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  h2: { flex: 1, color: C.text, fontFamily: H.bold, fontSize: 17 },
  more: { color: C.primary, fontFamily: F.semibold, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  rowIcon: { width: 56, height: 56, borderRadius: 14, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  status: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusT: { color: C.muted, fontFamily: F.regular, fontSize: 13, flexShrink: 1 },
  manage: { paddingHorizontal: 16, height: 44, borderRadius: 12, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  manageT: { color: C.primary, fontFamily: F.semibold, fontSize: 14 },
}));

export default function Creer() {
  const { t } = useI18n();
  return (
    <AuthGate icon="add-circle-outline" title={t("Créez avec un compte")} text={t("Invitations, billets d'événement, hôtel ou transport : connectez-vous pour créer et gérer.")}>
      <CreerInner />
    </AuthGate>
  );
}
