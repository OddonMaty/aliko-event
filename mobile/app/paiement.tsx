// Paiement d'une invitation ou de billets : la page SaaSpay s'ouvre ici ; au retour on vérifie la commande,
// puis (invitation) on la publie et on l'ouvre, ou (billets) on ouvre Mes Pass.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, WebViewNavigation } from "react-native-webview";

import { api } from "../lib/api";
import { F, H } from "../lib/fonts";
import { useI18n } from "../lib/i18n";
import { Button } from "../lib/kit";
import { backToInvitationList, goTab, openInvitationFresh } from "../lib/nav";
import { C, R, themed, useTheme } from "../lib/theme";

type Phase = "pay" | "check" | "done" | "failed" | "timeout";

export default function Paiement() {
  useTheme();
  const { t: tr } = useI18n();
  const p = useLocalSearchParams<{ orderId: string; invitationId?: string; url?: string; kind?: string; eventId?: string; tripId?: string }>();
  const transport = p.kind === "transport";
  const tickets = p.kind === "tickets" || transport;
  const [phase, setPhase] = useState<Phase>(p.url ? "pay" : "check");
  const [note, setNote] = useState("");
  const running = useRef(false);

  const verify = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setPhase("check");
    setNote("");
    try {
      for (let i = 0; i < 40; i++) {
        const r = await api<{ status: string }>(transport ? `/api/v1/transport/orders/${p.orderId}` : tickets ? `/api/v1/ticket-orders/${p.orderId}` : `/api/orders/${p.orderId}`);
        if (r.status === "paid") {
          if (!tickets) {
            try { await api(`/api/invitations/${p.invitationId}/publish`, { method: "POST" }); }
            catch (e) { setNote(e instanceof Error ? e.message : ""); }
          }
          setPhase("done");
          return;
        }
        if (r.status === "failed" || r.status === "cancelled") { setPhase("failed"); return; }
        await new Promise((res) => setTimeout(res, 3000));
      }
      setPhase("timeout");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "");
      setPhase("timeout");
    } finally { running.current = false; }
  }, [p.orderId, p.invitationId, tickets, transport]);

  useEffect(() => { if (!p.url) verify(); }, [p.url, verify]);

  function onNav(n: WebViewNavigation) {
    // Retour du prestataire : on quitte la page web et on vérifie nous-mêmes auprès du serveur.
    if ((n.url.includes("/acheter/retour") || n.url.includes("/billets/retour") || n.url.includes("/transport/retour")) && phase === "pay") verify();
  }

  const finish = () => (tickets ? goTab("mes-pass") : openInvitationFresh(String(p.invitationId)));
  const retry = () => (transport ? router.replace("/(tabs)/explorer") : tickets ? router.replace(p.eventId ? `/evenement/${p.eventId}` : "/(tabs)/explorer") : router.replace(`/editeur/${p.invitationId}`));

  if (phase === "pay") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Stack.Screen options={{ title: tr("Paiement"), headerBackTitle: tr("Retour") }} />
        <WebView
          source={{ uri: String(p.url) }}
          onNavigationStateChange={onNav}
          startInLoadingState
          renderLoading={() => <View style={s.center}><ActivityIndicator color={C.primary} /></View>}
          sharedCookiesEnabled
          style={{ flex: 1 }}
        />
        <Pressable onPress={verify} style={s.checkLink} accessibilityRole="button"><Text style={s.checkLinkT}>{tr("J'ai payé : vérifier")}</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={[s.center, { padding: 28, gap: 14, backgroundColor: C.bg }]}>
      <Stack.Screen options={{ title: tr("Paiement"), headerBackVisible: false, gestureEnabled: false }} />
      {phase === "check" && (<><ActivityIndicator color={C.primary} size="large" /><Text style={s.t}>{tr("Vérification du paiement…")}</Text><Text style={s.m}>{tr("Cela peut prendre quelques secondes.")}</Text></>)}
      {phase === "done" && (
        <>
          <View style={s.okIcon}><Ionicons name="checkmark" size={40} color={C.onPrimary} /></View>
          <Text style={s.t}>{tr("Paiement reçu")}</Text>
          <Text style={s.m}>{note || (transport ? tr("Vos billets de voyage avec QR code sont prêts dans Mes Pass.") : tickets ? tr("Vos billets avec QR code sont prêts dans Mes Pass.") : tr("Votre invitation est en ligne. Partagez-la à vos invités."))}</Text>
          <Button label={tickets ? tr("Voir mes billets") : tr("Ouvrir mon invitation")} onPress={finish} style={{ alignSelf: "stretch" }} />
        </>
      )}
      {phase === "failed" && (
        <>
          <Ionicons name="close-circle" size={56} color={C.bad} />
          <Text style={s.t}>{tr("Paiement non abouti")}</Text>
          <Text style={s.m}>{tr("Aucun montant n'a été prélevé. Vous pouvez réessayer.")}</Text>
          <Button label={transport ? tr("Revenir aux voyages") : tickets ? tr("Revenir à l'événement") : tr("Revenir à l'invitation")} onPress={retry} style={{ alignSelf: "stretch" }} />
        </>
      )}
      {phase === "timeout" && (
        <>
          <Ionicons name="time-outline" size={56} color={C.muted} />
          <Text style={s.t}>{tr("Paiement en cours de confirmation")}</Text>
          <Text style={s.m}>{note || tr("Nous n'avons pas encore reçu la confirmation. Si vous avez payé, elle arrivera sous peu.")}</Text>
          <Button label={tr("Vérifier à nouveau")} onPress={verify} style={{ alignSelf: "stretch" }} />
          <Button label={tickets ? tr("Voir mes billets") : tr("Retour à mes invitations")} variant="secondary" onPress={() => (tickets ? goTab("mes-pass") : backToInvitationList())} style={{ alignSelf: "stretch" }} />
        </>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  t: { color: C.text, fontFamily: H.bold, fontSize: 20, textAlign: "center" },
  m: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: "center" },
  okIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  checkLink: { alignItems: "center", padding: 14, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border, borderRadius: R.card },
  checkLinkT: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
}));
