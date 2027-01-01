// Écran « Invitations numériques », fidèle à la maquette « invitations_aliko_event_2 » :
// titre + bouton Créer, puces de catégorie, carte « En cours » (réponses, WhatsApp), puis « Modèles vedettes » en 2 colonnes.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";

import { API_URL, api, Invitation, usd } from "../../lib/api";
import { chooseTemplate } from "../../lib/actions";
import { AppHeader } from "../../lib/chrome";
import { useCatalog, useInvitations } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { C, R, themed, useTheme } from "../../lib/theme";
import { fmtDate } from "../../lib/ui";
import { AuthGate } from "../../lib/session";

const W = 160;

async function shareWhatsApp(inv: Invitation) {
  const text = `${inv.title || "Invitation"}\n${inv.url}`;
  const wa = `whatsapp://send?text=${encodeURIComponent(text)}`;
  try {
    if (await Linking.canOpenURL(wa)) return await Linking.openURL(wa);
  } catch { /* WhatsApp absent : partage système */ }
  Share.share({ message: text }).catch(() => {});
}

function MesInvitationsInner() {
  useTheme();
  const { t: tr } = useI18n();
  const { items, error, refreshing, refresh, loading } = useInvitations();
  const { catalog } = useCatalog();
  const [cat, setCat] = useState("");

  const current = useMemo(() => {
    const list = items ?? [];
    return list.find((i) => i.status === "published") ?? list.find((i) => i.status === "draft" || i.status === "unpaid") ?? null;
  }, [items]);
  const others = useMemo(() => (items ?? []).filter((i) => i.id !== current?.id), [items, current]);

  const featured = useMemo(() => {
    if (!catalog) return [];
    const out: { t: (typeof catalog.templates)[number]; c: (typeof catalog.categories)[number] }[] = [];
    for (const c of catalog.categories) {
      if (cat && c.id !== cat) continue;
      for (const t of catalog.templates) if (t.categories.includes(c.id)) out.push({ t, c });
    }
    return out;
  }, [catalog, cat]);
  const minEssentiel = catalog ? Math.min(...catalog.categories.map((c) => c.prices.essentiel)) : 0;

  async function removeDraft(inv: Invitation) {
    Alert.alert(tr("Supprimer ce brouillon ?"), tr("Il sera effacé définitivement."), [
      { text: tr("Annuler"), style: "cancel" },
      { text: tr("Supprimer"), style: "destructive", onPress: async () => {
        try { await api(`/api/v1/invitations/${inv.id}`, { method: "DELETE" }); refresh(); }
        catch (e) { Alert.alert(tr("Suppression impossible"), e instanceof Error ? e.message : "Erreur"); }
      } },
    ]);
  }

  const open = (inv: Invitation) => router.push(inv.status === "unpaid" ? `/editeur/${inv.id}` : `/invitation/${inv.id}`);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.primary} />}
      >
        <View style={s.titleRow}>
          <Text style={s.title}>{tr("Invitations numériques")}</Text>
          <Pressable onPress={() => router.push("/modeles")} style={s.create} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={20} color={C.onPrimary} />
            <Text style={s.createT}>{tr("Créer une invitation")}</Text>
          </Pressable>
        </View>

        {!!catalog && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {[{ id: "", label: tr("Tous") }, ...catalog.categories].map((c) => (
              <Pressable key={c.id || "all"} onPress={() => setCat(c.id)} style={[s.chip, cat === c.id && s.chipOn]}>
                <Text style={[s.chipT, cat === c.id && { color: C.onPrimary }]} numberOfLines={1}>{c.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {!!error && <Text style={{ color: C.bad, fontFamily: F.medium }}>{error}</Text>}
        {loading && <ActivityIndicator color={C.primary} />}

        {current && (
          <View style={s.card}>
            <View style={s.cardTop}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[s.badge, current.status !== "published" && s.badgeWait]}>
                  {current.status === "published" ? tr("En cours") : tr("Brouillon")}
                </Text>
                <Text style={s.cardTitle} numberOfLines={2}>{current.title || tr("Sans titre")}</Text>
                <Text style={s.cardSub} numberOfLines={1}>{fmtDate(current.date)}</Text>
              </View>
              <View style={s.qr}><Ionicons name="qr-code" size={26} color={C.primary} /></View>
            </View>
            {current.status === "published" && (
              <View style={{ gap: 8 }}>
                <View style={s.rsvpRow}>
                  <Text style={s.cardSub}>{tr("Réponses reçues")}</Text>
                  <Text style={s.rsvpN}>{current.rsvpCount} / {current.guestCount || current.guestLimit}</Text>
                </View>
                <View style={s.bar}><View style={[s.barFill, { width: `${Math.min(100, Math.round((current.rsvpCount / Math.max(1, current.guestCount || current.guestLimit)) * 100))}%` }]} /></View>
              </View>
            )}
            <View style={s.btnRow}>
              {current.status === "published" ? (
                <>
                  <Pressable onPress={() => shareWhatsApp(current)} style={[s.btn, s.btnPrimary]} accessibilityRole="button">
                    <Ionicons name="share-social" size={18} color={C.onPrimary} />
                    <Text style={[s.btnT, { color: C.onPrimary }]} numberOfLines={2}>{tr("Partager WhatsApp")}</Text>
                  </Pressable>
                  <Pressable onPress={() => open(current)} style={[s.btn, s.btnGrey]} accessibilityRole="button">
                    <Ionicons name="people" size={18} color={C.text} />
                    <Text style={s.btnT} numberOfLines={2}>{tr("Voir les RSVP")}</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Pressable onPress={() => open(current)} style={[s.btn, s.btnPrimary]} accessibilityRole="button">
                    <Ionicons name="create-outline" size={18} color={C.onPrimary} />
                    <Text style={[s.btnT, { color: C.onPrimary }]} numberOfLines={2}>{tr("Continuer")}</Text>
                  </Pressable>
                  {current.status === "unpaid" && (
                    <Pressable onPress={() => removeDraft(current)} style={[s.btn, s.btnGrey]} accessibilityRole="button">
                      <Ionicons name="trash-outline" size={18} color={C.text} />
                      <Text style={s.btnT} numberOfLines={2}>{tr("Supprimer")}</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          </View>
        )}

        {others.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={s.h2}>{tr("Mes invitations")}</Text>
            {others.map((i) => (
              <Pressable key={i.id} onPress={() => open(i)} style={s.row} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={s.rowT} numberOfLines={1}>{i.title || tr("Sans titre")}</Text>
                  <Text style={s.cardSub} numberOfLines={1}>{fmtDate(i.date)}</Text>
                </View>
                <Text style={[s.badge, i.status !== "published" && s.badgeWait]}>{i.status === "published" ? tr("En cours") : tr("Brouillon")}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
            ))}
          </View>
        )}

        <View style={s.featHead}>
          <Text style={s.h2}>{tr("Modèles vedettes")}</Text>
          {!!catalog && <Text style={s.from}>{tr("Dès")} {usd(minEssentiel)} / {catalog.baseGuests} {tr("invités")}</Text>}
        </View>
        {!catalog ? <ActivityIndicator color={C.primary} /> : (
          <View style={s.grid}>
            {featured.map(({ t, c }) => (
              <View key={`${t.id}-${c.id}`} style={s.tpl}>
                <View style={s.tplImgBox}>
                  <Image source={{ uri: `${API_URL}/api/m/preview/${t.id}?c=${c.id}` }} style={s.tplImg} resizeMode="cover" />
                  <Text style={s.priceBadge}>{usd(c.prices.essentiel)}</Text>
                </View>
                <View style={{ padding: 10, gap: 4 }}>
                  <Text style={s.tplName} numberOfLines={1}>{t.name}</Text>
                  <Text style={s.cardSub} numberOfLines={1}>{c.tagline || c.label}</Text>
                  <Pressable onPress={() => chooseTemplate(t.id, c.id, t.name)} style={s.perso} accessibilityRole="button">
                    <Text style={s.persoT}>{tr("Personnaliser")}</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, color: C.text, fontFamily: H.extrabold, fontSize: 24, lineHeight: 30 },
  create: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.primary, borderRadius: R.btn, paddingHorizontal: 12, paddingVertical: 12, maxWidth: 170 },
  createT: { color: C.onPrimary, fontFamily: F.bold, fontSize: 13, flexShrink: 1 },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: R.pill, backgroundColor: C.card2 },
  chipOn: { backgroundColor: C.primary },
  chipT: { color: C.text, fontFamily: F.medium, fontSize: 14 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 14, borderWidth: 1, borderColor: C.border },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  badge: { alignSelf: "flex-start", backgroundColor: C.card2, color: C.primary, fontFamily: F.bold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, overflow: "hidden" },
  badgeWait: { backgroundColor: C.border, color: C.muted },
  cardTitle: { color: C.text, fontFamily: F.semibold, fontSize: 17, lineHeight: 22 },
  cardSub: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  qr: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  rsvpRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rsvpN: { color: C.primary, fontFamily: F.extrabold, fontSize: 16 },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.card2, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4, backgroundColor: C.primary },
  btnRow: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, minHeight: 52, borderRadius: R.btn, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 10 },
  btnPrimary: { backgroundColor: C.primary },
  btnGrey: { backgroundColor: C.card2 },
  btnT: { color: C.text, fontFamily: F.medium, fontSize: 14, flexShrink: 1, textAlign: "center" },
  h2: { color: C.text, fontFamily: H.bold, fontSize: 17 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.card, borderRadius: R.card, padding: 12, borderWidth: 1, borderColor: C.border },
  rowT: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  featHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  from: { color: C.primary, fontFamily: F.medium, fontSize: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  tpl: { width: "47.5%", backgroundColor: C.card, borderRadius: R.card, overflow: "hidden", borderWidth: 1, borderColor: C.border },
  tplImgBox: { width: "100%", aspectRatio: 3 / 4, backgroundColor: C.card2 },
  tplImg: { width: "100%", height: "100%" },
  priceBadge: { position: "absolute", top: 8, right: 8, backgroundColor: C.primary, color: C.onPrimary, fontFamily: F.extrabold, fontSize: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.btn, overflow: "hidden" },
  tplName: { color: C.text, fontFamily: F.semibold, fontSize: 16 },
  perso: { marginTop: 6, backgroundColor: C.card2, borderRadius: R.btn, minHeight: 44, alignItems: "center", justifyContent: "center" },
  persoT: { color: C.text, fontFamily: F.medium, fontSize: 14 },
}));

export default function MesInvitations() {
  const { t } = useI18n();
  return (
    <AuthGate icon="mail-outline" title={t("Vos invitations vous attendent")} text={t("Connectez-vous pour créer vos invitations et suivre les réponses de vos invités.")}>
      <MesInvitationsInner />
    </AuthGate>
  );
}
