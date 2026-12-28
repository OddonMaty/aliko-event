// Écran « Invités et réponses » (maquette de l'éditeur, écran 6) : bannière de l'invitation, chiffres,
// puis trois vues : invités (liens personnels), réponses reçues, livre d'or. Tout en vert.
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, Guest, GuestbookMsg, Rsvp } from "../../lib/api";
import { openWeb } from "../../lib/data";
import { F, H } from "../../lib/fonts";
import { AddGuestsSheet, GuestSheet, PartyType } from "../../lib/guests/Sheets";
import { useI18n } from "../../lib/i18n";
import { Button } from "../../lib/kit";
import { fmtDate } from "../../lib/ui";
import { C, R, themed, useTheme } from "../../lib/theme";
import { dateLocale } from "../../lib/locale";

interface Detail {
  invitation: { id: string; slug: string; url: string; status: string; title: string; subtitle: string; date: string | null; guestLimit: number; tier: string; rsvpEnabled: boolean; guestbookEnabled: boolean; expiresAt: string | null };
  guests: Guest[];
  rsvps: Rsvp[];
  guestbook: GuestbookMsg[];
}

type View3 = "guests" | "rsvps" | "book";
type Kind = "yes" | "wait" | "no";

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
const people = (n: number, tr: (fr: string, en?: string) => string) => (n > 1 ? tr(`${n} personnes`, `${n} people`) : tr("1 personne", "1 person"));

/** Réponse → puce : « maybe » reste en attente, la décision n'est pas prise. */
const kindOf = (attendance: string | null): Kind => (attendance === "yes" ? "yes" : attendance === "no" ? "no" : "wait");

async function sendWhatsApp(text: string) {
  const wa = `whatsapp://send?text=${encodeURIComponent(text)}`;
  try {
    if (await Linking.canOpenURL(wa)) return await Linking.openURL(wa);
  } catch { /* WhatsApp absent : partage système */ }
  Share.share({ message: text }).catch(() => {});
}

export default function InvitesEtReponses() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState<View3>("guests");
  const [adding, setAdding] = useState(false);
  const [sel, setSel] = useState<Guest | null>(null);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    try {
      setD(await api<Detail>(`/api/v1/invitations/${id}`));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Erreur réseau", "Network error"));
    }
  }, [id, tr]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const stats = useMemo(() => {
    if (!d) return { yes: 0, wait: 0, no: 0, expected: 0 };
    const yes = d.rsvps.filter((r) => r.attendance === "yes");
    return {
      yes: yes.length,
      no: d.rsvps.filter((r) => r.attendance === "no").length,
      wait: d.guests.filter((g) => kindOf(g.attendance) === "wait").length,
      expected: yes.reduce((n, r) => n + r.party_size, 0),
    };
  }, [d]);

  const back = () => (router.canGoBack() ? router.back() : router.navigate("/mes-invitations"));

  if (!d) {
    return (
      <View style={[s.root, { justifyContent: "center", padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        {error ? (
          <View style={{ gap: 12 }}>
            <Text style={s.err}>{error}</Text>
            <Button label={tr("Réessayer", "Try again")} onPress={load} />
            <Button label={tr("Retour", "Back")} variant="secondary" onPress={back} />
          </View>
        ) : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }

  const inv = d.invitation;
  const published = inv.status === "published";
  const editable = inv.status === "draft" || published;
  const left = Math.max(0, inv.guestLimit - d.guests.length);
  // expiresAt = minuit (Kinshasa) qui suit le dernier jour en ligne : on affiche ce dernier jour.
  const lastDay = inv.expiresAt ? new Date(new Date(inv.expiresAt).getTime() - 60_000 + 3_600_000).toISOString().slice(0, 10) : null;

  async function copy(text: string, done: string) {
    await Clipboard.setStringAsync(text);
    Alert.alert(done);
  }

  async function publish() {
    setPublishing(true);
    try {
      await api(`/api/invitations/${id}/publish`, { method: "POST" });
      await load();
    } catch (e) {
      Alert.alert(tr("Publication impossible", "Could not publish"), e instanceof Error ? e.message : "Erreur", [
        { text: tr("Fermer", "Close"), style: "cancel" },
        { text: tr("Modifier", "Edit"), onPress: () => router.push(`/editeur/${id}`) },
      ]);
    } finally {
      setPublishing(false);
    }
  }

  async function addGuests(names: string[], partyType: PartyType) {
    try {
      await api(`/api/invitations/${id}/guests`, { method: "POST", body: { names, partyType } });
      await load();
      return true;
    } catch (e) {
      Alert.alert(tr("Impossible d'ajouter", "Could not add"), e instanceof Error ? e.message : "Erreur");
      return false;
    }
  }

  async function saveGuest(g: Guest, patch: { name?: string; partyType?: PartyType }) {
    try {
      await api(`/api/invitations/${id}/guests`, { method: "PATCH", body: { guestId: g.id, ...patch } });
      await load();
      return true;
    } catch (e) {
      Alert.alert(tr("Modification impossible", "Could not update"), e instanceof Error ? e.message : "Erreur");
      return false;
    }
  }

  function removeGuest(g: Guest) {
    Alert.alert(tr("Retirer cet invité ?", "Remove this guest?"), tr(`${g.name} ne pourra plus utiliser son lien personnel.`, `${g.name} will no longer be able to use their personal link.`), [
      { text: tr("Annuler", "Cancel"), style: "cancel" },
      {
        text: tr("Retirer", "Remove"), style: "destructive", onPress: async () => {
          try {
            await api(`/api/invitations/${id}/guests?guestId=${g.id}`, { method: "DELETE" });
            setSel(null);
            await load();
          } catch (e) {
            Alert.alert(tr("Suppression impossible", "Could not remove"), e instanceof Error ? e.message : "Erreur");
          }
        },
      },
    ]);
  }

  function removeInvitation() {
    const paid = inv.status !== "unpaid" && inv.status !== "awaiting_payment";
    Alert.alert(
      tr("Supprimer cette invitation ?", "Delete this invitation?"),
      paid
        ? tr("L'invitation, ses invités, leurs réponses, les mots doux et les photos seront supprimés définitivement. Si vous avez déjà payé, l'équipe Aliko examinera votre demande de remboursement.", "The invitation, its guests, replies, messages and photos will be permanently deleted. If you already paid, the Aliko team will review your refund request.")
        : tr("Elle sera effacée définitivement.", "It will be permanently deleted."),
      [
        { text: tr("Annuler", "Cancel"), style: "cancel" },
        {
          text: tr("Supprimer", "Delete"), style: "destructive", onPress: async () => {
            try {
              await api(`/api/v1/invitations/${id}`, { method: "DELETE" });
              router.navigate("/mes-invitations");
            } catch (e) {
              Alert.alert(tr("Suppression impossible", "Could not delete"), e instanceof Error ? e.message : "Erreur");
            }
          },
        },
      ],
    );
  }

  function hideMessage(m: GuestbookMsg) {
    Alert.alert(tr("Masquer ce message ?", "Hide this message?"), tr("Il ne sera plus visible sur l'invitation.", "It will no longer show on the invitation."), [
      { text: tr("Annuler", "Cancel"), style: "cancel" },
      {
        text: tr("Masquer", "Hide"), style: "destructive", onPress: async () => {
          try {
            await api(`/api/invitations/${id}/guestbook?messageId=${m.id}`, { method: "DELETE" });
            await load();
          } catch (e) {
            Alert.alert(tr("Action impossible", "Could not do that"), e instanceof Error ? e.message : "Erreur");
          }
        },
      },
    ]);
  }

  const guestMsg = (g: Guest) => tr(`${g.name}, voici votre invitation personnelle : ${g.link}`, `${g.name}, here is your personal invitation: ${g.link}`);
  const book = d.guestbook.filter((m) => !m.hidden);
  const tabs: [View3, string, number][] = [
    ["guests", tr("Invités", "Guests"), d.guests.length],
    ["rsvps", tr("Réponses", "Replies"), d.rsvps.length],
    ["book", tr("Livre d'or", "Guestbook"), book.length],
  ];

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}>
          <Ionicons name="arrow-back" size={24} color={C.text} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.hTitle} numberOfLines={1}>{tr("Invités et réponses", "Guests and replies")}</Text>
          <Text style={s.hSub} numberOfLines={1}>{inv.title}</Text>
        </View>
        {editable && (
          <Pressable onPress={() => openWeb(`/m/apercu/${id}`, inv.title || "Aperçu")} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Aperçu plein écran", "Full-screen preview")} style={s.hBtn}>
            <Ionicons name="eye-outline" size={24} color={C.primary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        keyboardShouldPersistTaps="handled"
      >
        {published ? (
          <View style={s.banner}>
            <View style={s.bannerTop}>
              <View style={s.bannerIcon}><Ionicons name="checkmark" size={18} color={C.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={s.bannerTitle}>{tr("Invitation publiée", "Invitation published")}</Text>
                <Text style={s.bannerSub}>{tr("Partagez le lien ou envoyez à chaque invité.", "Share the link or send it to each guest.")}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={s.link}>
                <Ionicons name="link" size={16} color="#FFFFFF" />
                <Text style={s.linkT} numberOfLines={1}>{inv.url.replace(/^https?:\/\//, "")}</Text>
              </View>
              <Pressable onPress={() => copy(inv.url, tr("Lien copié", "Link copied"))} accessibilityRole="button" accessibilityLabel={tr("Copier le lien", "Copy link")} style={[s.sq, { backgroundColor: "#FFFFFF" }]}>
                <Ionicons name="copy-outline" size={20} color="#0B6E4F" />
              </Pressable>
              <Pressable onPress={() => sendWhatsApp(`${inv.title}\n${inv.url}`)} accessibilityRole="button" accessibilityLabel={tr("Partager sur WhatsApp", "Share on WhatsApp")} style={[s.sq, { backgroundColor: "#B6E8D2" }]}>
                <Ionicons name="logo-whatsapp" size={20} color="#0B6E4F" />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={s.note}>
            <Text style={s.noteTitle}>
              {inv.status === "draft" ? tr("Invitation prête, pas encore publiée", "Invitation ready, not published yet")
                : inv.status === "awaiting_payment" ? tr("Paiement en cours de confirmation", "Payment being confirmed")
                : inv.status === "suspended" ? tr("Invitation suspendue", "Invitation suspended")
                : tr("Invitation archivée", "Invitation archived")}
            </Text>
            <Text style={s.noteSub}>
              {inv.status === "draft" ? tr("Publiez-la pour obtenir le lien à partager.", "Publish it to get the link to share.")
                : inv.status === "awaiting_payment" ? tr("Tirez l'écran vers le bas pour actualiser.", "Pull down to refresh.")
                : tr("Vous gardez l'accès aux invités et aux réponses reçues.", "You keep access to the guests and replies received.")}
            </Text>
            {inv.status === "draft" && <Button label={tr("Publier l'invitation", "Publish the invitation")} onPress={publish} busy={publishing} />}
          </View>
        )}

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Stat value={stats.yes} label={tr("Confirmés", "Confirmed")} color={C.primary} />
          <Stat value={stats.wait} label={tr("En attente", "Waiting")} color={C.text} />
          <Stat value={stats.no} label={tr("Refusés", "Declined")} color={C.text} />
        </View>
        <Text style={s.expect}>
          {tr(`${people(stats.expected, tr)} attendues · ${d.guests.length} sur ${inv.guestLimit} invités nommés`, `${people(stats.expected, tr)} expected · ${d.guests.length} of ${inv.guestLimit} named guests`)}
        </Text>

        <View style={s.seg} accessibilityRole="tablist">
          {tabs.map(([k, label, n]) => (
            <Pressable key={k} onPress={() => setView(k)} accessibilityRole="tab" accessibilityState={{ selected: view === k }} style={[s.segBtn, view === k && s.segOn]}>
              <Text style={[s.segT, view === k && { color: C.primary }]} numberOfLines={1}>{label}{n ? ` ${n}` : ""}</Text>
            </Pressable>
          ))}
        </View>

        {view === "guests" && (
          <View style={{ gap: 8 }}>
            {d.guests.length === 0 && <Empty icon="people-outline" title={tr("Aucun invité nommé", "No named guests")} text={tr("Ajoutez vos invités : chacun reçoit un lien personnel et son QR d'entrée.", "Add your guests: each one gets a personal link and an entry QR.")} />}
            {d.guests.map((g) => {
              const n = g.partySize ?? (g.partyType === "couple" ? 2 : 1);
              return (
                <Pressable key={g.id} onPress={() => setSel(g)} accessibilityRole="button" accessibilityLabel={g.name} style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
                  <View style={s.avatar}><Text style={s.avatarT}>{initials(g.name)}</Text></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.name} numberOfLines={1}>{g.name}</Text>
                    <Text style={s.sub} numberOfLines={1}>{g.attendance === "no" ? tr("Ne vient pas", "Not coming") : people(n, tr)}{g.checkedIn ? ` · ${tr("Entré(e)", "Checked in")}` : ""}</Text>
                  </View>
                  <StatusChip kind={kindOf(g.attendance)} maybe={g.attendance === "maybe"} />
                </Pressable>
              );
            })}
          </View>
        )}

        {view === "rsvps" && (
          <View style={{ gap: 8 }}>
            {!inv.rsvpEnabled && <Text style={s.sub}>{tr("Les réponses sont désactivées pour cette invitation.", "Replies are turned off for this invitation.")}</Text>}
            {d.rsvps.length === 0 && <Empty icon="mail-open-outline" title={tr("Aucune réponse pour le moment", "No replies yet")} text={tr("Les réponses arrivent ici dès qu'un invité confirme.", "Replies show up here as soon as a guest answers.")} />}
            {d.rsvps.map((r) => (
              <View key={r.id} style={[s.card, { gap: 8 }]}>
                <View style={s.rowIn}>
                  <View style={s.avatar}><Text style={s.avatarT}>{initials(r.name)}</Text></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.name} numberOfLines={1}>{r.name}</Text>
                    <Text style={s.sub} numberOfLines={1}>{r.attendance === "no" ? tr("Ne vient pas", "Not coming") : people(r.party_size, tr)} · {shortDate(r.created_at)}</Text>
                  </View>
                  <StatusChip kind={kindOf(r.attendance)} maybe={r.attendance === "maybe"} />
                </View>
                {!!r.drink && <Detail icon="wine-outline" text={r.drink} />}
                {!!r.phone && <Detail icon="call-outline" text={r.phone} onPress={() => Linking.openURL(`tel:${r.phone}`).catch(() => {})} />}
                {!!r.message && <Detail icon="chatbubble-ellipses-outline" text={r.message} />}
              </View>
            ))}
          </View>
        )}

        {view === "book" && (
          <View style={{ gap: 8 }}>
            {!inv.guestbookEnabled && <Text style={s.sub}>{tr("Le livre d'or est désactivé pour cette invitation.", "The guestbook is turned off for this invitation.")}</Text>}
            {book.length === 0 && <Empty icon="book-outline" title={tr("Aucun message pour le moment", "No messages yet")} text={tr("Les mots doux de vos invités apparaîtront ici.", "Your guests' notes will show up here.")} />}
            {book.map((m) => (
              <View key={m.id} style={[s.card, { gap: 6 }]}>
                <View style={s.rowIn}>
                  <View style={s.avatar}><Text style={s.avatarT}>{initials(m.name)}</Text></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.name} numberOfLines={1}>{m.name}</Text>
                    <Text style={s.sub}>{shortDate(m.created_at)}</Text>
                  </View>
                  <Pressable onPress={() => hideMessage(m)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Masquer ce message", "Hide this message")} style={s.hide}>
                    <Ionicons name="eye-off-outline" size={18} color={C.muted} />
                  </Pressable>
                </View>
                <Text style={s.msg}>{m.message}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.danger}>
          {!!lastDay && (
            <Text style={s.sub}>
              {tr(`Cette invitation reste en ligne jusqu'au ${fmtDate(lastDay)}, puis elle est supprimée automatiquement avec ses invités, leurs réponses et ses photos.`, `This invitation stays online until ${fmtDate(lastDay)}, then it is deleted automatically with its guests, replies and photos.`)}
            </Text>
          )}
          {inv.status !== "suspended" && (
            <Pressable onPress={removeInvitation} accessibilityRole="button" style={s.del}>
              <Ionicons name="trash-outline" size={18} color={C.bad} />
              <Text style={{ color: C.bad, fontFamily: F.bold, fontSize: 14 }}>{tr("Supprimer l'invitation", "Delete the invitation")}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label={tr("Ajouter un invité", "Add a guest")}
          icon={<Ionicons name="add" size={20} color={C.onPrimary} />}
          style={{ flex: 1 }}
          disabled={!editable}
          onPress={() => (left > 0 ? setAdding(true) : Alert.alert(tr("Liste complète", "Guest list full"), tr(`Votre formule permet ${inv.guestLimit} invités nommés.`, `Your plan allows ${inv.guestLimit} named guests.`)))}
        />
        <Button label={tr("Modifier", "Edit")} variant="secondary" onPress={() => router.push(`/editeur/${id}`)} style={{ flexShrink: 0 }} />
      </View>

      <AddGuestsSheet visible={adding} onClose={() => setAdding(false)} onAdd={addGuests} left={left} />
      <GuestSheet
        guest={sel}
        onClose={() => setSel(null)}
        onWhatsApp={(g) => sendWhatsApp(guestMsg(g))}
        onShare={(g) => Share.share({ message: guestMsg(g) }).catch(() => {})}
        onCopy={(g) => copy(g.link, tr("Lien copié", "Link copied"))}
        onSave={saveGuest}
        onDelete={removeGuest}
      />
    </View>
  );
}

function shortDate(iso: string) {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "" : dt.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  useTheme();
  return (
    <View style={s.stat}>
      <Text style={[s.statV, { color }]}>{value}</Text>
      <Text style={s.statL} numberOfLines={1}>{label}</Text>
    </View>
  );
}

/** Puce de statut : le texte et l'icône disent le sens, pas seulement la couleur. */
function StatusChip({ kind, maybe }: { kind: Kind; maybe?: boolean }) {
  const { t: tr } = useI18n();
  useTheme();
  const d = {
    yes: { bg: C.card2, fg: C.primary, icon: "checkmark" as const, label: tr("Confirmé", "Confirmed") },
    wait: { bg: C.bg, fg: C.muted, icon: "time-outline" as const, label: maybe ? tr("Peut-être", "Maybe") : tr("En attente", "Waiting") },
    no: { bg: C.border, fg: C.text, icon: "close" as const, label: tr("Refusé", "Declined") },
  }[kind];
  return (
    <View style={[s.chip, { backgroundColor: d.bg }, kind === "wait" && { borderWidth: 1, borderColor: C.border }]}>
      <Ionicons name={d.icon} size={13} color={d.fg} />
      <Text style={{ color: d.fg, fontFamily: F.bold, fontSize: 12 }} numberOfLines={1}>{d.label}</Text>
    </View>
  );
}

function Detail({ icon, text, onPress }: { icon: keyof typeof Ionicons.glyphMap; text: string; onPress?: () => void }) {
  useTheme();
  const body = (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
      <Ionicons name={icon} size={16} color={C.primary} style={{ marginTop: 2 }} />
      <Text style={[s.msg, { flex: 1 }]}>{text}</Text>
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="link">{body}</Pressable> : body;
}

function Empty({ icon, title, text }: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string }) {
  useTheme();
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}><Ionicons name={icon} size={26} color={C.primary} /></View>
      <Text style={s.emptyT}>{title}</Text>
      <Text style={[s.sub, { textAlign: "center" }]}>{text}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  err: { color: C.bad, fontFamily: F.medium, fontSize: 14, textAlign: "center" },
  header: { backgroundColor: C.card, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  hBtn: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.extrabold, fontSize: 16, lineHeight: 20 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  banner: { backgroundColor: C.primary, borderRadius: 18, padding: 14, gap: 10 },
  bannerTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  bannerIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  bannerTitle: { color: "#FFFFFF", fontFamily: H.extrabold, fontSize: 15, lineHeight: 20 },
  bannerSub: { color: "#D5EBE3", fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  link: { flex: 1, minWidth: 0, height: 44, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.16)", flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
  linkT: { flex: 1, color: "#FFFFFF", fontFamily: F.semibold, fontSize: 13 },
  sq: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  note: { backgroundColor: C.card, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  noteTitle: { color: C.text, fontFamily: H.bold, fontSize: 15 },
  noteSub: { color: C.muted, fontFamily: F.regular, fontSize: 13, lineHeight: 18 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  statV: { fontFamily: H.extrabold, fontSize: 22, lineHeight: 28 },
  statL: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  expect: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: -4 },
  seg: { flexDirection: "row", gap: 4, padding: 4, backgroundColor: C.border, borderRadius: 14 },
  segBtn: { flex: 1, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  segOn: { backgroundColor: C.card, shadowColor: "#111827", shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segT: { color: C.muted, fontFamily: F.bold, fontSize: 13 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, minHeight: 60, shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  rowIn: { flexDirection: "row", alignItems: "center", gap: 12 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 12, shadowColor: "#111827", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  avatarT: { color: C.primary, fontFamily: F.extrabold, fontSize: 14 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 14, lineHeight: 18 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 16 },
  msg: { color: C.text, fontFamily: F.regular, fontSize: 14, lineHeight: 20 },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  hide: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  empty: { alignItems: "center", gap: 8, paddingVertical: 28, paddingHorizontal: 20 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  emptyT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  danger: { gap: 6, marginTop: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.border },
  del: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: R.btn, borderWidth: 1, borderColor: C.bad },
  bar: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
}));
