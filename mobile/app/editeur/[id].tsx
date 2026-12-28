// Éditeur d'invitation natif (maquette de l'éditeur : Infos · Programme · Photos · Aperçu et paiement).
// Les modifications s'enregistrent toutes seules ; la formule se choisit à la fin, avant de payer.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, ApiError, webUrl } from "../../lib/api";
import { openWeb } from "../../lib/data";
import { InfosTab } from "../../lib/editor/InfosTab";
import { PhotosTab } from "../../lib/editor/PhotosTab";
import { PlanTab } from "../../lib/editor/PlanTab";
import { ProgramTab } from "../../lib/editor/ProgramTab";
import { Content, EditData, money, TierId } from "../../lib/editor/types";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button } from "../../lib/kit";
import { openInvitationFresh } from "../../lib/nav";
import { C, R, themed, useTheme } from "../../lib/theme";

type SaveState = "idle" | "saving" | "saved" | "error";

export default function Editeur() {
  useTheme();
  const { t: tr, lang: appLang } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<EditData | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [content, setContent] = useState<Content | null>(null);
  const [slug, setSlug] = useState("");
  const [tierId, setTierId] = useState<TierId>("standard");
  const [guests, setGuests] = useState(50);
  const [currency, setCurrency] = useState<"USD" | "CDF">("USD");
  const [tab, setTab] = useState(0);
  const [save, setSave] = useState<SaveState>("idle");
  const [saveErr, setSaveErr] = useState("");
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollView>(null);

  const dirty = useRef(false);
  const appLangRef = useRef(appLang);
  appLangRef.current = appLang;
  const saving = useRef(false);
  const latest = useRef<{ content: Content | null; slug: string }>({ content: null, slug: "" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const baseSlug = useRef("");

  const load = useCallback(async () => {
    try {
      const d = await api<EditData>(`/api/v1/invitations/${id}/edit`);
      setData(d);
      // Brouillon sans langue choisie : l'invitation prend la langue de l'app (sinon le rendu suivait la langue du téléphone,
      // alors que l'écran indiquait « Français »). Une invitation déjà publiée garde sa langue.
      if (!d.invitation.content.lang && d.invitation.status !== "published") {
        d.invitation.content = { ...d.invitation.content, lang: appLangRef.current };
        dirty.current = true;
      }
      setContent(d.invitation.content);
      setSlug(d.invitation.slug);
      baseSlug.current = d.invitation.slug;
      latest.current = { content: d.invitation.content, slug: d.invitation.slug };
      setTierId(d.invitation.tier);
      setGuests(d.invitation.guestLimit);
      setLoadErr("");
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Erreur réseau");
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  /** Envoie le contenu au serveur (un seul envoi à la fois). Renvoie vrai si tout est enregistré. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saving.current) return false;
    if (!dirty.current) return true;
    const cur = latest.current;
    if (!cur.content) return true;
    dirty.current = false;
    saving.current = true;
    setSave("saving");
    let ok = false;
    try {
      const body: { content: Content; slug?: string } = {
        content: { ...cur.content, program: cur.content.program.filter((p) => p.label.trim()) },
      };
      if (cur.slug && cur.slug !== baseSlug.current) body.slug = cur.slug;
      await api(`/api/invitations/${id}`, { method: "PUT", body });
      if (body.slug) baseSlug.current = body.slug;
      setSave("saved");
      setSaveErr("");
      ok = true;
    } catch (e) {
      dirty.current = true;
      setSave("error");
      setSaveErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      saving.current = false;
      // Des modifications sont arrivées pendant l'envoi : on les enregistre aussi.
      if (ok && dirty.current) schedule();
    }
    return ok && !dirty.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function schedule() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { flush(); }, 900);
  }

  const set = useCallback((p: Partial<Content>) => {
    setContent((c) => {
      const next = c ? { ...c, ...p } : c;
      latest.current.content = next;
      return next;
    });
    dirty.current = true;
    schedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSlug = (v: string) => {
    setSlug(v);
    latest.current.slug = v;
    dirty.current = true;
    schedule();
  };

  // On enregistre en quittant l'écran.
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (dirty.current) flush(); }, [flush]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab > 0) { setTab(tab - 1); return true; }
      return false;
    });
    return () => sub.remove();
  }, [tab]);

  if (!data || !content) {
    return (
      <View style={[s.center, { backgroundColor: C.bg }]}>
        <Stack.Screen options={{ headerShown: false }} />
        {loadErr ? (
          <Pressable onPress={load} style={{ alignItems: "center", gap: 8, padding: 24 }}>
            <Text style={{ color: C.bad, fontFamily: F.medium, textAlign: "center" }}>{loadErr}</Text>
            <Text style={{ color: C.primary, fontFamily: F.bold }}>{tr("Réessayer")}</Text>
          </Pressable>
        ) : <ActivityIndicator color={C.primary} />}
      </View>
    );
  }

  const inv = data.invitation;
  const unpaid = inv.status === "unpaid";
  const tier = data.tiers.find((x) => x.id === (unpaid ? tierId : inv.tier)) ?? data.tiers[0];
  const price = tier.prices[String(unpaid ? guests : inv.guestLimit)] ?? tier.prices[String(data.guestLimits[0])];
  const TABS = [tr("Infos", "Info"), tr("Programme", "Program"), tr("Photos", "Photos"), tr("Aperçu", "Preview")];

  const go = (n: number) => { setTab(n); scroll.current?.scrollTo({ y: 0, animated: false }); };

  async function openPreview() {
    if (!(await flushNow())) return;
    openWeb(`/m/apercu/${id}`, tr("Aperçu", "Preview"));
  }
  async function flushNow(): Promise<boolean> {
    // Si un envoi est en cours, on attend sa fin avant de vérifier qu'il ne reste rien.
    for (let i = 0; i < 20 && saving.current; i++) await new Promise((r) => setTimeout(r, 250));
    const ok = await flush();
    if (!ok && !saving.current && dirty.current) Alert.alert(tr("Modifications non enregistrées", "Changes not saved"), saveErr || tr("Vérifiez les champs puis réessayez.", "Check the fields and try again."));
    return ok;
  }

  async function choosePlan(t: TierId, g: number) {
    const prev = { t: tierId, g: guests };
    setTierId(t);
    setGuests(g);
    try {
      await api(`/api/v1/invitations/${id}/plan`, { method: "PATCH", body: { tier: t, guests: g } });
    } catch (e) {
      setTierId(prev.t);
      setGuests(prev.g);
      Alert.alert(tr("Formule non applicable", "Plan not applicable"), e instanceof Error ? e.message : "Erreur");
    }
  }

  async function pay() {
    if (busy) return;
    // Vérifications avant l'envoi : on dit clairement quoi compléter, au bon endroit.
    const c = content!;
    const title = c.title.trim();
    const missing = !title || data!.sampleTitles.includes(title)
      ? tr(`Remplacez le titre d'exemple « ${title} » par vos noms (onglet Infos).`, `Replace the sample title "${title}" with your names (Info tab).`)
      : !c.date ? tr("Choisissez la date de l'événement (onglet Infos).", "Choose the event date (Info tab).")
      : !c.venueName.trim() ? tr("Indiquez le lieu de l'événement (onglet Infos).", "Enter the event venue (Info tab).")
      : "";
    if (missing) { go(0); Alert.alert(tr("À compléter avant de payer", "To complete before paying"), missing); return; }
    setBusy(true);
    try {
      if (!(await flushNow())) return;
      const r = await api<{ orderId: string; redirectUrl?: string; next?: string; paid?: boolean }>(`/api/v1/invitations/${id}/pay`, {
        method: "POST", body: { currency, method: data!.payment === "test" ? "test" : "card" },
      });
      if (r.paid) { router.replace({ pathname: "/paiement", params: { orderId: r.orderId, invitationId: String(id), url: "" } }); return; }
      const url = r.redirectUrl ?? (r.next ? await webUrl(r.next) : "");
      if (!url) throw new Error(tr("Paiement indisponible"));
      router.push({ pathname: "/paiement", params: { orderId: r.orderId, invitationId: String(id), url } });
    } catch (e) {
      const incomplete = e instanceof ApiError && e.code === "incomplete";
      if (incomplete) go(0);
      Alert.alert(incomplete ? tr("À compléter avant de payer", "To complete before paying") : tr("Paiement impossible", "Payment failed"), e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(false); }
  }

  async function publish() {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await flushNow())) return;
      if (inv.status === "draft") await api(`/api/invitations/${id}/publish`, { method: "POST" });
      openInvitationFresh(String(id));
    } catch (e) {
      Alert.alert(tr("Publication impossible", "Could not publish"), e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(false); }
  }

  const status = save === "saving" ? tr("Enregistrement…", "Saving…") : save === "error" ? tr("Non enregistré", "Not saved") : save === "saved" ? tr("Brouillon enregistré", "Draft saved") : unpaid ? tr("Brouillon", "Draft") : tr("Modifications automatiques", "Automatic saving");

  let cta: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean };
  if (tab < 3) cta = { label: tr(`Continuer : ${TABS[tab + 1]}`, `Next: ${TABS[tab + 1]}`), onPress: () => go(tab + 1) };
  else if (unpaid) {
    cta = data.payment === "none"
      ? { label: tr("Paiement bientôt disponible"), onPress: () => {}, disabled: true }
      : { label: tr(`Payer ${money(price, currency)}${data.payment === "saspay" ? " avec SaaSpay" : " (test)"}`, `Pay ${money(price, currency)}${data.payment === "saspay" ? " with SaaSpay" : " (test)"}`), onPress: pay, busy };
  } else cta = { label: inv.status === "published" ? tr("Terminer", "Done") : tr("Publier", "Publish"), onPress: publish, busy };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle} numberOfLines={1}>{inv.categoryLabel} · {inv.templateName}</Text>
          <Text style={[s.hSub, save === "error" && { color: C.bad }]} numberOfLines={1}>{status}</Text>
        </View>
        <Pressable onPress={openPreview} hitSlop={10} accessibilityLabel={tr("Aperçu", "Preview")} style={s.hBtn}><Ionicons name="eye-outline" size={24} color={C.text} /></Pressable>
      </View>
      <View style={s.tabs}>
        {TABS.map((l, i) => (
          <Pressable key={l} onPress={() => go(i)} style={[s.tab, tab === i && s.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === i }}>
            <Text style={[s.tabT, tab === i && { color: C.primary, fontFamily: F.bold }]} numberOfLines={1}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {save === "error" && !!saveErr && (
        <Pressable onPress={() => flush()} style={s.errBar}><Text style={s.errT} numberOfLines={3}>{saveErr}</Text><Text style={s.errRetry}>{tr("Réessayer")}</Text></Pressable>
      )}

      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {tab === 0 && <InfosTab content={content} set={set} data={data} tr={tr} onPreview={openPreview} />}
        {tab === 1 && <ProgramTab content={content} set={set} data={data} tier={tier} tr={tr} goPlan={() => go(3)} />}
        {tab === 2 && <PhotosTab id={String(id)} category={inv.category} content={content} set={set} tier={tier} tr={tr} goPlan={() => go(3)} />}
        {tab === 3 && (
          <PlanTab
            data={data} content={content} tier={tier} guests={unpaid ? guests : inv.guestLimit} currency={currency} setCurrency={setCurrency}
            onPlan={choosePlan} slug={slug} setSlug={changeSlug} tr={tr} onFull={openPreview} canChangePlan={unpaid} refresh={flush}
          />
        )}
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button label={cta.label} onPress={cta.onPress} busy={cta.busy} disabled={cta.disabled} style={{ flex: 1 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingBottom: 8, backgroundColor: C.card },
  hBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  hTitle: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  hSub: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 1 },
  tabs: { flexDirection: "row", backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: "transparent" },
  tabOn: { borderBottomColor: C.primary },
  tabT: { color: C.muted, fontFamily: F.medium, fontSize: 14 },
  errBar: { backgroundColor: "#FDECEA", paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  errT: { flex: 1, color: "#8A1C14", fontFamily: F.medium, fontSize: 13 },
  errRetry: { color: C.primary, fontFamily: F.bold, fontSize: 13 },
  bar: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border },
}));
