import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { api, API_URL, getToken, MyTicket, webUrl } from "../api";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { C, themed, useTheme } from "../theme";
import { Button, Empty } from "../ui";
import { dateLocale } from "../locale";

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lubumbashi" });
const fmtHour = (iso: string) => new Date(iso).toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });

/** Un billet est « passé » s'il est utilisé, remboursé, ou si l'événement date de plus de 12 h. */
export const isPastTicket = (k: MyTicket) => k.status === "used" || k.status === "refunded" || new Date(k.startsAt).getTime() < Date.now() - 12 * 3600 * 1000;

// Liste des billets (onglet Mes Pass) : carte verte en-tête, titulaire / date / type, QR code d'entrée, référence, consigne.
export function TicketsPanel({ items, error, reload, past, extra, extraCount = 0 }: { items: MyTicket[] | null; error: string; reload: () => void; past: boolean; extra?: ReactNode; extraCount?: number }) {
  useTheme();
  const { t } = useI18n();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const seen = new Set<string>();

  function refund(orderId: string, free: boolean) {
    Alert.alert(
      free ? t("Annuler cette commande ?") : t("Annuler et être remboursé ?"),
      t("Les billets de cette commande ne seront plus valables."),
      [
        { text: t("Garder mes billets"), style: "cancel" },
        {
          text: t("Annuler"), style: "destructive",
          onPress: async () => {
            setBusy(orderId);
            try { await api(`/api/ticket-orders/${orderId}/refund`, { method: "POST" }); await reload(); }
            catch (e) { Alert.alert(t("Annulation impossible"), e instanceof Error ? e.message : t("Erreur réseau")); }
            finally { setBusy(null); }
          },
        },
      ],
    );
  }
  useEffect(() => { getToken().then(setToken); }, []);

  if (!items || !token) {
    return (
      <View style={s.center}>
        {error ? <><Text style={{ color: C.bad }}>{error}</Text><Button label={t("Réessayer")} variant="ghost" onPress={reload} /></> : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }
  const list = items.filter((k) => isPastTicket(k) === past);
  if (list.length === 0 && extraCount > 0) return <View style={{ gap: 18 }}>{extra}</View>;
  if (list.length === 0) {
    return (
      <View style={s.center}>
        <Empty title={past ? t("Aucun billet passé") : t("Aucun billet à venir")} text={past ? t("Vos billets utilisés ou expirés apparaîtront ici.") : t("Achetez un billet pour un événement : il apparaîtra ici avec son QR code.")} />
        {!past && <Button label={t("Voir les événements")} variant="ghost" onPress={() => router.replace({ pathname: "/explorer", params: { section: "events" } })} />}
      </View>
    );
  }
  return (
    <View style={{ gap: 18 }}>
      {extra}
      {list.map((k) => {
        const refunded = k.status === "refunded";
        const used = k.status === "used";
        const first = !!k.orderId && !seen.has(k.orderId);
        if (k.orderId) seen.add(k.orderId);
        return (
          <View key={k.code} style={s.card}>
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.eyebrow}>{t("Billet d'événement")}</Text>
                <Text style={s.title} numberOfLines={2}>{k.title}</Text>
              </View>
              <View style={s.headIcon}><Ionicons name="ticket-outline" size={26} color="#FFFFFF" /></View>
            </View>
            <View style={s.cols}>
              <Col label={t("Titulaire")} value={k.holder ?? "—"} />
              <Col label={fmtDay(k.startsAt)} value={fmtHour(k.startsAt)} />
              <Col label={t("Type")} value={k.type} accent />
            </View>
            {!!(k.venue || k.city) && <Text style={s.place} numberOfLines={1}>{[k.venue, k.city].filter(Boolean).join(", ")}</Text>}
            <View style={s.qrBox}>
              <View style={s.qrWrap}>
                <Image source={{ uri: `${API_URL}/api/tickets/${k.code}/qr`, headers: { Authorization: `Bearer ${token}` } }} style={[s.qr, (used || refunded) && { opacity: 0.3 }]} />
              </View>
              <Text style={s.ref}>REF : {k.code}</Text>
            </View>
            <View style={s.dash} />
            <View style={s.foot}>
              <Text style={[s.footT, (used || refunded) && { color: C.muted }]}>
                {refunded ? (k.eventCancelled ? t("Événement annulé — billet remboursé") : t("Billet annulé — remboursé")) : used ? t("Déjà utilisé") : t("Présentez ce code QR à l'entrée")}
              </Text>
              {!refunded && (
                <Pressable style={s.link} onPress={async () => { try { await Linking.openURL(await webUrl(`/api/tickets/${k.code}/pdf`)); } catch { /* réseau */ } }} accessibilityRole="button">
                  <Text style={s.linkT}>{t("Télécharger en PDF")}</Text>
                </Pressable>
              )}
              {first && !refunded && k.refundable === false && k.status === "valid" && (
                <Text style={{ color: C.muted, fontFamily: F.regular, fontSize: 12 }}>{t("Billet non remboursable (sauf annulation de l'événement).")}</Text>
              )}
              {first && k.canRefund && k.orderId && (
                <Pressable style={s.refund} disabled={busy === k.orderId} onPress={() => refund(k.orderId!, k.total === 0)} accessibilityRole="button">
                  {busy === k.orderId ? <ActivityIndicator color={C.bad} /> : <Text style={s.refundT}>{k.total === 0 ? t("Annuler ma commande") : t("Annuler et me faire rembourser")}</Text>}
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Col({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={s.colL} numberOfLines={1}>{label}</Text>
      <Text style={[s.colV, accent && { color: C.primary }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  center: { paddingVertical: 30, gap: 12 },
  card: { backgroundColor: C.card, borderRadius: 24, overflow: "hidden", shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  head: { backgroundColor: C.primary, padding: 18, flexDirection: "row", alignItems: "center", gap: 12 },
  eyebrow: { color: "#9FE3C6", fontFamily: F.semibold, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.6 },
  title: { color: "#FFFFFF", fontFamily: H.bold, fontSize: 19, lineHeight: 25, marginTop: 2 },
  headIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  cols: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 18 },
  colL: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  colV: { color: C.text, fontFamily: F.semibold, fontSize: 15 },
  place: { color: C.muted, fontFamily: F.regular, fontSize: 13, paddingHorizontal: 18, paddingTop: 10 },
  qrBox: { margin: 18, borderRadius: 20, borderWidth: 1, borderColor: C.border, alignItems: "center", paddingVertical: 16, gap: 10 },
  qrWrap: { backgroundColor: "#fff", padding: 10, borderRadius: 14 },
  qr: { width: 210, height: 210 },
  ref: { color: C.text, fontFamily: F.medium, fontSize: 13 },
  dash: { marginHorizontal: 18, borderTopWidth: 1, borderStyle: "dashed", borderColor: C.border },
  foot: { backgroundColor: C.card2, padding: 16, alignItems: "center", gap: 8, marginTop: 14 },
  footT: { color: C.text, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
  link: { minHeight: 40, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: C.primary, alignItems: "center", justifyContent: "center" },
  linkT: { color: C.primary, fontFamily: F.bold, fontSize: 13 },
  refund: { minHeight: 40, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: C.bad, alignItems: "center", justifyContent: "center" },
  refundT: { color: C.bad, fontFamily: F.bold, fontSize: 13 },
}));
