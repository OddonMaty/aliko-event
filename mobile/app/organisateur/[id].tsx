// Gestion d'un événement par son organisateur : ventes, contrôle d'entrée, modification, mise en vente, annulation.
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, usd } from "../../lib/api";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Badge, Button, Field } from "../../lib/kit";
import { evDateTime, KINDS, OrgDetail } from "../../lib/organizer";
import { C, R, themed, useTheme } from "../../lib/theme";

export default function ManageEvent() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<OrgDetail | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    try { setD(await api<OrgDetail>(`/api/v1/organizer/events/${id}`)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error")); }
  }, [id, tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/creer"));

  async function setStatus(status: "draft" | "published") {
    if (busy) return;
    setBusy(true);
    try { await api(`/api/events/${id}`, { method: "PUT", body: { status } }); await load(); }
    catch (e) { Alert.alert(status === "published" ? tr("Mise en vente impossible", "Could not publish") : tr("Action impossible", "Action failed"), e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  }

  function confirmCancel() {
    if (!d) return;
    Alert.alert(
      tr("Annuler l'événement ?", "Cancel the event?"),
      d.stats.sold > 0
        ? tr(`Les ${d.stats.sold} billet(s) vendus seront annulés, les acheteurs remboursés et prévenus. Cette action est définitive.`, `The ${d.stats.sold} ticket(s) sold will be voided, buyers refunded and notified. This cannot be undone.`)
        : tr("L'événement sera annulé définitivement.", "The event will be cancelled for good."),
      [
        { text: tr("Retour", "Back"), style: "cancel" },
        {
          text: tr("Annuler l'événement", "Cancel the event"), style: "destructive",
          onPress: async () => {
            setBusy(true);
            try { await api(`/api/events/${id}/cancel`, { method: "POST", body: { reason: reason.trim() } }); setCancelling(false); setReason(""); await load(); }
            catch (e) { Alert.alert(tr("Annulation impossible", "Could not cancel"), e instanceof Error ? e.message : "Erreur"); }
            finally { setBusy(false); }
          },
        },
      ],
    );
  }

  async function copy() {
    if (!d) return;
    await Clipboard.setStringAsync(d.event.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const kindLabel = (k: string) => { const f = KINDS.find((x) => x.id === k); return f ? tr(f.fr, f.en) : k; };
  const e = d?.event;
  const cancelled = !!d?.cancelled;
  const statusLabel = cancelled ? tr("Annulé", "Cancelled") : e?.status === "published" ? tr("En vente", "On sale") : e?.status === "draft" ? tr("Brouillon", "Draft") : tr("Suspendu par Aliko Event", "Suspended by Aliko Event");

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle} numberOfLines={1}>{e?.title ?? tr("Mon événement", "My event")}</Text>
          <Text style={s.hSub}>{tr("Gérer l'événement", "Manage event")}</Text>
        </View>
      </View>

      {!d && !error && <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} />}
      {!d && !!error && <View style={{ padding: 24, gap: 12 }}><Text style={s.err}>{error}</Text><Button label={tr("Réessayer", "Try again")} onPress={load} /></View>}

      {d && e && (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 32 }} refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
          <View style={s.top}>
            {e.coverUrl ? <Image source={{ uri: e.coverUrl }} style={s.cover} resizeMode="cover" /> : <View style={[s.cover, s.coverEmpty]}><Ionicons name="image-outline" size={26} color={C.muted} /></View>}
            <View style={{ flex: 1, gap: 6 }}>
              <Badge label={statusLabel} tone={e.status === "published" && !cancelled ? "gold" : "neutral"} />
              <Text style={s.title} numberOfLines={3}>{e.title}</Text>
              <Text style={s.sub} numberOfLines={2}>{kindLabel(e.kind)} · {evDateTime(e.startsAt)}</Text>
              {!!(e.venue || e.city) && <Text style={s.sub} numberOfLines={2}>{[e.venue, e.city].filter(Boolean).join(", ")}</Text>}
            </View>
          </View>

          {cancelled && (
            <View style={s.cancelBox}>
              <Text style={s.boxT}>{tr("Événement annulé", "Event cancelled")}</Text>
              <Text style={s.sub}>
                {d.cancelled?.reason ? `${tr("Motif", "Reason")} : ${d.cancelled.reason}. ` : ""}
                {tr(`${d.cancelled?.refunded ?? 0} commande(s) remboursée(s) pour ${usd(d.cancelled?.refundedUsdCents ?? 0)}. Aucune commission ni versement n'est dû sur ces ventes.`, `${d.cancelled?.refunded ?? 0} order(s) refunded for ${usd(d.cancelled?.refundedUsdCents ?? 0)}. No commission or payout is due on these sales.`)}
              </Text>
            </View>
          )}

          <View style={s.tiles}>
            {([
              [tr("Billets vendus", "Tickets sold"), String(d.stats.sold)],
              [tr("Entrées validées", "Entries checked"), String(d.stats.used)],
              [tr("Ventes", "Sales"), usd(d.stats.gross)],
              [tr("À recevoir (net)", "To receive (net)"), usd(d.stats.net)],
            ] as const).map(([l, v]) => (
              <View key={l} style={s.tile}><Text style={s.tileV} numberOfLines={1} adjustsFontSizeToFit>{v}</Text><Text style={s.tileL} numberOfLines={2}>{l}</Text></View>
            ))}
          </View>

          {e.status === "published" && !cancelled && (
            <View style={s.card}>
              <Text style={s.boxT}>{tr("Votre événement est en vente", "Your event is on sale")}</Text>
              <Text style={s.sub}>{tr("Partagez le lien : le visiteur choisit son billet, le paie et reçoit son QR code dans « Mes Pass ».", "Share the link: visitors pick a ticket, pay and get their QR code in “My Passes”.")}</Text>
              <Text style={s.link} numberOfLines={1} selectable>{e.url}</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button variant="secondary" label={copied ? tr("Copié", "Copied") : tr("Copier", "Copy")} onPress={copy} icon={<Ionicons name={copied ? "checkmark" : "copy-outline"} size={18} color={C.primary} />} style={{ flex: 1 }} />
                <Button label={tr("Partager", "Share")} onPress={() => Share.share({ message: `${e.title} — ${e.url}` })} icon={<Ionicons name="share-social-outline" size={18} color={C.onPrimary} />} style={{ flex: 1 }} />
              </View>
            </View>
          )}

          {!cancelled && (
            <View style={{ gap: 10 }}>
              {e.status === "published" && <Button label={tr("Contrôler les entrées", "Check entries")} onPress={() => router.push(`/scanner/${id}`)} icon={<Ionicons name="qr-code-outline" size={20} color={C.onPrimary} />} />}
              <Button variant="secondary" label={tr("Modifier l'événement", "Edit event")} onPress={() => router.push({ pathname: "/organisateur/nouveau", params: { id: String(id) } })} icon={<Ionicons name="create-outline" size={20} color={C.primary} />} />
              {e.status === "draft" && <Button label={tr("Mettre en vente", "Put on sale")} onPress={() => setStatus("published")} busy={busy} />}
              {e.status === "published" && <Button variant="secondary" label={tr("Retirer de la vente", "Take off sale")} onPress={() => setStatus("draft")} busy={busy} />}
            </View>
          )}

          <Text style={s.h}>{tr("Billets", "Tickets")}</Text>
          <View style={{ gap: 8 }}>
            {d.types.map((x) => {
              const pct = x.quantity ? Math.min(1, (x.sold + x.held) / x.quantity) : 0;
              return (
                <View key={x.id} style={s.typeRow}>
                  <View style={s.typeTop}>
                    <Text style={s.typeName} numberOfLines={1}>{x.name}</Text>
                    <Text style={s.typePrice}>{x.priceUsdCents ? usd(x.priceUsdCents) : tr("Gratuit", "Free")}</Text>
                  </View>
                  <View style={s.bar}><View style={[s.barFill, { width: `${Math.round(pct * 100)}%` }]} /></View>
                  <Text style={s.sub}>{tr(`${x.sold} vendu(s) sur ${x.quantity}`, `${x.sold} sold of ${x.quantity}`)}{x.held ? ` · ${tr(`${x.held} en cours de paiement`, `${x.held} being paid`)}` : ""}</Text>
                </View>
              );
            })}
          </View>

          <Pressable onPress={() => router.push("/organisateur/versements")} style={s.linkRow} accessibilityRole="button">
            <Ionicons name="wallet-outline" size={22} color={C.primary} />
            <Text style={s.linkRowT}>{tr("Mes versements", "My payouts")}</Text>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>

          <Text style={s.h}>{tr("Acheteurs", "Buyers")}</Text>
          {d.buyers.length === 0 ? <Text style={s.sub}>{tr("Aucune vente pour le moment.", "No sales yet.")}</Text> : (
            <View style={s.list}>
              {d.buyers.map((b, i) => (
                <View key={b.code} style={[s.buyer, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}>
                  <Text style={s.buyerT} numberOfLines={1}>{b.holder ?? b.buyer} · {b.type}</Text>
                  <Text style={[s.buyerS, b.status === "valid" && { color: C.primary, fontFamily: F.bold }]}>{b.status === "used" ? tr("Entré", "Checked in") : tr("Valide", "Valid")}</Text>
                </View>
              ))}
            </View>
          )}

          {d.canCancel && (
            <View style={s.dangerBox}>
              {!cancelling ? (
                <Pressable onPress={() => setCancelling(true)} accessibilityRole="button" style={s.dangerRow}>
                  <Ionicons name="close-circle-outline" size={22} color={C.bad} />
                  <Text style={s.dangerT}>{tr("Annuler l'événement", "Cancel the event")}</Text>
                </Pressable>
              ) : (
                <View style={{ gap: 10 }}>
                  <Text style={s.boxT}>{tr("Annuler et rembourser", "Cancel and refund")}</Text>
                  <Text style={s.sub}>{tr("Tous les acheteurs sont remboursés et prévenus par l'app. Indiquez le motif, ils le verront.", "All buyers are refunded and notified. Enter the reason, they will see it.")}</Text>
                  <Field label={tr("Motif", "Reason")} value={reason} onChangeText={setReason} maxLength={300} multiline />
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Button variant="secondary" label={tr("Retour", "Back")} onPress={() => setCancelling(false)} style={{ flex: 1 }} />
                    <Button label={tr("Annuler l'événement", "Cancel the event")} onPress={confirmCancel} busy={busy} style={{ flex: 1.4, backgroundColor: C.bad }} />
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  top: { flexDirection: "row", gap: 14, backgroundColor: C.card, borderRadius: R.card, padding: 14 },
  cover: { width: 96, aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: C.card2 },
  coverEmpty: { alignItems: "center", justifyContent: "center" },
  title: { color: C.text, fontFamily: H.extrabold, fontSize: 18, lineHeight: 23 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 19 },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: "48%", flexGrow: 1, backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 2 },
  tileV: { color: C.text, fontFamily: H.extrabold, fontSize: 22 },
  tileL: { color: C.muted, fontFamily: F.regular, fontSize: 12 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 10, borderWidth: 1, borderColor: C.primary },
  boxT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  link: { color: C.primary, fontFamily: F.medium, fontSize: 13, backgroundColor: C.card2, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBox: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 6, borderWidth: 1, borderColor: C.bad },
  h: { color: C.text, fontFamily: H.bold, fontSize: 17, marginTop: 4 },
  typeRow: { backgroundColor: C.card, borderRadius: R.card, padding: 14, gap: 8 },
  typeTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  typeName: { flex: 1, color: C.text, fontFamily: F.bold, fontSize: 15 },
  typePrice: { color: C.primary, fontFamily: F.bold, fontSize: 15 },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.card2, overflow: "hidden" },
  barFill: { height: 8, borderRadius: 4, backgroundColor: C.primary },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 14 },
  linkRowT: { flex: 1, color: C.text, fontFamily: F.semibold, fontSize: 15 },
  list: { backgroundColor: C.card, borderRadius: R.card, paddingHorizontal: 14 },
  buyer: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  buyerT: { flex: 1, color: C.text, fontFamily: F.regular, fontSize: 14 },
  buyerS: { color: C.muted, fontFamily: F.medium, fontSize: 13 },
  dangerBox: { backgroundColor: C.card, borderRadius: R.card, padding: 14, borderWidth: 1, borderColor: C.border, marginTop: 8 },
  dangerRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36 },
  dangerT: { color: C.bad, fontFamily: F.bold, fontSize: 15 },
}));
