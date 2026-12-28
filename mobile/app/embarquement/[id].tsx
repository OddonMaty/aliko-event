// Embarquement d'un départ (même écran que le contrôle des entrées, maquette « scanner_qr_aliko_event_2 ») : caméra, résultat,
// compteur d'embarqués, et mode hors connexion (manifeste téléchargé + embarquements renvoyés au retour du réseau).
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button } from "../../lib/kit";
import { BoardingManifest as Manifest, downloadBoardingManifest as downloadManifest, isTripCode as isTicketCode, loadBoardingManifest as loadManifest, loadBoardingQueue as loadQueue, QueuedBoarding as QueuedScan, saveBoardingQueue as saveQueue } from "../../lib/boarding-store";
import { normalizeCode } from "../../lib/scan-store";
import { C, themed, useTheme } from "../../lib/theme";
import { dateLocale } from "../../lib/locale";

type Res = { kind: "ok" | "used" | "invalid" | "error"; title: string; line?: string; note?: string; at: string };

const GREEN = "#0B6E4F";
const MINT = "#9FE3C6";
const clock = (d = new Date()) => d.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export default function Embarquement() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [perm, askPerm] = useCameraPermissions();
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [online, setOnline] = useState(true);
  const [res, setRes] = useState<Res | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState("");
  const [count, setCount] = useState(0);

  const busy = useRef(false);
  const cool = useRef<{ code: string; at: number } | null>(null);
  const used = useRef<Set<string>>(new Set()); // billets déjà entrés (liste + scans de cet appareil)
  const index = useRef<Map<string, { holder: string | null; type: string }>>(new Map());
  const queueRef = useRef<QueuedScan[]>([]);
  const syncing = useRef(false);

  const applyManifest = useCallback((m: Manifest | null) => {
    setManifest(m);
    index.current = new Map((m?.passengers ?? []).map((k) => [k.code, { holder: k.name, type: k.className }]));
    for (const k of m?.passengers ?? []) if (k.boarded) used.current.add(k.code);
    setCount(used.current.size);
  }, []);

  const setQ = useCallback((q: QueuedScan[]) => { queueRef.current = q; setQueue(q); saveQueue(String(id), q); }, [id]);

  /** Renvoie les entrées contrôlées hors connexion. Un billet déjà utilisé ailleurs est signalé, sans rien écraser. */
  const flush = useCallback(async () => {
    if (syncing.current || queueRef.current.length === 0) return;
    syncing.current = true;
    try {
      const batch = queueRef.current.slice(0, 500);
      const r = await withTimeout(api<{ results: { code: string; result: string }[] }>(`/api/v1/transport/trips/${id}/sync`, { method: "POST", body: { scans: batch } }), 10000);
      setOnline(true);
      const sent = new Set(batch.map((b) => `${b.code}|${b.at}`));
      setQ(queueRef.current.filter((x) => !sent.has(`${x.code}|${x.at}`)));
      const conflicts = r.results.filter((x) => x.result !== "ok").length;
      setNote(conflicts > 0 ? tr(`${conflicts} billet(s) déjà utilisé(s) ailleurs pendant la coupure.`, `${conflicts} ticket(s) already used elsewhere during the outage.`) : "");
    } catch (e) {
      if (!(e as { status?: number }).status) setOnline(false);
    } finally { syncing.current = false; }
  }, [id, setQ, tr]);

  // Chargement : liste enregistrée, file en attente, puis mise à jour de la liste si le réseau est là.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [m, q] = await Promise.all([loadManifest(String(id)), loadQueue(String(id))]);
      if (!alive) return;
      queueRef.current = q; setQueue(q);
      for (const x of q) used.current.add(x.code);
      applyManifest(m);
      try {
        const fresh = await withTimeout(downloadManifest(String(id)), 20000);
        if (!alive) return;
        for (const x of queueRef.current) { const t = fresh.passengers.find((k) => k.code === x.code); if (t) t.boarded = true; }
        applyManifest(fresh);
        setOnline(true);
      } catch (e) {
        if (!(e as { status?: number }).status) setOnline(false);
        else setNote(e instanceof Error ? e.message : "");
      }
      if (alive) { setLoading(false); flush(); }
    })();
    return () => { alive = false; };
  }, [id, applyManifest, flush]);

  useEffect(() => { const t = setInterval(flush, 15000); return () => clearInterval(t); }, [flush]);

  const show = useCallback((r: Omit<Res, "at">) => {
    setRes({ ...r, at: clock() });
    // La caméra reprend toute seule : le résultat reste affiché jusqu'au scan suivant.
    setTimeout(() => { busy.current = false; }, 1400);
  }, []);

  const check = useCallback(async (raw: string) => {
    const code = normalizeCode(raw);
    const now = Date.now();
    if (busy.current) return;
    if (cool.current && cool.current.code === code && now - cool.current.at < 4000) return;
    busy.current = true;
    cool.current = { code, at: now };
    if (!isTicketCode(code)) return show({ kind: "invalid", title: tr("Code illisible", "Unreadable code"), line: tr("Ce n'est pas un billet de voyage Aliko Event.", "This is not an Aliko Event travel ticket.") });

    try {
      const r = await withTimeout(api<{ result: string; passenger?: string | null; className?: string; at?: string | null; message?: string }>(`/api/v1/transport/trips/${id}/scan`, { method: "POST", body: { code } }), 6000);
      setOnline(true);
      if (r.result === "ok") {
        used.current.add(code); setCount(used.current.size);
        show({ kind: "ok", title: `${r.className ?? tr("Billet", "Ticket")} · ${tr("Embarqué", "Boarded")}`, line: r.passenger ?? undefined });
        flush();
      } else if (r.result === "used") {
        show({ kind: "used", title: tr("Déjà embarqué", "Already boarded"), line: r.passenger ?? undefined, note: r.at ? tr(`Embarqué à ${clock(new Date(r.at))}`, `Boarded at ${clock(new Date(r.at))}`) : undefined });
      } else {
        show({ kind: "invalid", title: tr("Billet refusé", "Ticket refused"), line: r.message ?? undefined });
      }
      return;
    } catch (e) {
      const status = (e as { status?: number }).status;
      if (status) return show({ kind: "error", title: tr("Contrôle impossible", "Could not check"), line: e instanceof Error ? e.message : undefined });
      setOnline(false);
    }

    // Hors connexion : contrôle dans la liste téléchargée.
    const t = index.current.get(code);
    if (!manifest && index.current.size === 0) {
      return show({ kind: "error", title: tr("Pas de liste hors-ligne", "No offline list"), line: tr("Reconnectez-vous une fois pour télécharger le manifeste.", "Reconnect once to download the manifest.") });
    }
    if (!t) return show({ kind: "invalid", title: tr("Billet inconnu", "Unknown ticket"), line: tr("Absent du manifeste enregistré sur ce téléphone.", "Not in the manifest saved on this phone."), note: manifest ? tr(`Liste du ${clock(new Date(manifest.generatedAt))}`, `List from ${clock(new Date(manifest.generatedAt))}`) : undefined });
    if (used.current.has(code)) return show({ kind: "used", title: tr("Déjà embarqué", "Already boarded"), line: t.holder ?? undefined });
    used.current.add(code); setCount(used.current.size);
    setQ([...queueRef.current, { code, at: new Date().toISOString() }]);
    show({ kind: "ok", title: `${t.type} · ${tr("Embarqué", "Boarded")}`, line: t.holder ?? undefined, note: tr("Contrôlé hors connexion", "Checked offline") });
  }, [id, manifest, flush, setQ, show, tr]);

  const total = manifest?.passengers.length ?? 0;
  const pending = queue.length;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/embarquement"));
  const tone = useMemo(() => (res?.kind === "ok" ? GREEN : res?.kind === "used" || res?.kind === "invalid" || res?.kind === "error" ? C.bad : C.muted), [res]);

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      {perm?.granted && !loading ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={(e) => { check(e.data); }} />
      ) : null}
      <View style={s.shade} pointerEvents="none" />

      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <View style={s.session}>
          <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.back}><Ionicons name="arrow-back" size={22} color="#FFFFFF" /></Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.sLabel}>{tr("Départ contrôlé", "Trip being checked")}</Text>
            <Text style={s.sTitle} numberOfLines={1}>{manifest ? `${manifest.trip.fromCity} → ${manifest.trip.toCity} · ${manifest.trip.vessel}` : "…"}</Text>
          </View>
          <Pressable onPress={() => router.push(`/embarquement/manifeste/${id}`)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Manifeste passagers", "Passenger manifest")} style={s.back}><Ionicons name="people-outline" size={22} color="#FFFFFF" /></Pressable>
        </View>
        <View style={s.pills}>
          <View style={[s.pill, { flex: 1 }, !online && { borderColor: MINT }]}>
            <Ionicons name={online ? "wifi" : "cloud-offline-outline"} size={16} color={online ? "#FFFFFF" : MINT} />
            <Text style={[s.pillT, !online && { color: MINT }]} numberOfLines={2}>
              {online ? (pending > 0 ? tr(`En ligne · ${pending} à envoyer`, `Online · ${pending} to send`) : tr("En ligne", "Online")) : tr(`Mode hors-ligne actif · ${pending} scan${pending > 1 ? "s" : ""} en attente`, `Offline mode · ${pending} scan${pending > 1 ? "s" : ""} waiting`)}
            </Text>
          </View>
          <View style={s.pill}>
            <Text style={s.pillT}>{total > 0 ? `${count} / ${total}` : `${count}`} {tr("embarqués", "boarded")}</Text>
          </View>
        </View>
        {!!note && <Text style={s.note}>{note}</Text>}
      </View>

      <View style={s.center} pointerEvents="box-none">
        {loading ? (
          <ActivityIndicator color="#FFFFFF" size="large" />
        ) : !perm ? null : !perm.granted ? (
          <View style={s.permBox}>
            <Ionicons name="camera-outline" size={40} color="#FFFFFF" />
            <Text style={s.permT}>{tr("La caméra est nécessaire pour scanner les billets.", "The camera is needed to scan tickets.")}</Text>
            <Button label={tr("Autoriser la caméra", "Allow camera")} onPress={askPerm} />
          </View>
        ) : (
          <View style={s.frame}>
            <View style={[s.corner, { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 24 }]} />
            <View style={[s.corner, { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 24 }]} />
            <View style={[s.corner, { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 24 }]} />
            <View style={[s.corner, { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 24 }]} />
            <Text style={s.hint}>{tr("Centrer le QR code du billet de voyage", "Center the travel ticket QR code")}</Text>
          </View>
        )}
      </View>

      <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={s.grab} />
        {res ? (
          <View style={s.resRow}>
            <View style={[s.resIcon, { backgroundColor: tone }]}>
              <Ionicons name={res.kind === "ok" ? "checkmark" : "close"} size={34} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={[s.resT, { color: tone }]} numberOfLines={2}>{res.title}</Text>
              {!!res.line && <Text style={s.resL} numberOfLines={2}>{res.line}</Text>}
              <Text style={s.resN}>{res.kind === "ok" ? tr(`Embarqué à ${res.at}`, `Boarded at ${res.at}`) : res.note ?? ""}{res.kind === "ok" && res.note ? ` · ${res.note}` : ""}</Text>
            </View>
          </View>
        ) : (
          <Text style={s.idle}>{tr("Le résultat de chaque scan s'affiche ici.", "Each scan result shows up here.")}</Text>
        )}

        {manual ? (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} placeholder="TR-XXXXXXXXXXXXXXXXXX" placeholderTextColor={C.field} style={s.input} />
            <Button label={tr("Valider", "Check")} onPress={() => { busy.current = false; cool.current = null; check(typed); setTyped(""); }} disabled={typed.trim().length < 5} style={{ minHeight: 48 }} />
          </View>
        ) : (
          <Pressable onPress={() => setManual(true)} accessibilityRole="button" style={s.manualBtn}>
            <Ionicons name="keypad-outline" size={18} color={GREEN} />
            <Text style={s.manualT}>{tr("Saisir le code à la main", "Type the code")}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0E1512" },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(8,20,15,0.45)" },
  top: { paddingHorizontal: 16, gap: 10 },
  session: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(20,32,27,0.92)", borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  sLabel: { color: "#B7C9C1", fontFamily: F.regular, fontSize: 12 },
  sTitle: { color: "#FFFFFF", fontFamily: F.semibold, fontSize: 16 },
  pills: { flexDirection: "row", gap: 10 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.28)", backgroundColor: "rgba(20,32,27,0.72)", paddingVertical: 10, paddingHorizontal: 14 },
  pillT: { color: "#FFFFFF", fontFamily: F.bold, fontSize: 14, flexShrink: 1 },
  note: { color: MINT, fontFamily: F.medium, fontSize: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  frame: { width: 260, height: 260, borderRadius: 28, alignItems: "center", justifyContent: "flex-end", paddingBottom: 18 },
  corner: { position: "absolute", width: 48, height: 48, borderColor: MINT },
  hint: { color: "#FFFFFF", fontFamily: F.medium, fontSize: 14, textAlign: "center", textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 6 },
  permBox: { alignItems: "center", gap: 12, padding: 20 },
  permT: { color: "#FFFFFF", fontFamily: F.medium, fontSize: 15, textAlign: "center" },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  grab: { alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: C.border },
  resRow: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 76 },
  resIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  resT: { fontFamily: H.bold, fontSize: 20, lineHeight: 25 },
  resL: { color: C.text, fontFamily: F.medium, fontSize: 16 },
  resN: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  idle: { color: C.muted, fontFamily: F.regular, fontSize: 14, textAlign: "center", paddingVertical: 22 },
  input: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.field, backgroundColor: C.card, color: C.text, fontFamily: F.medium, fontSize: 15, paddingHorizontal: 14 },
  manualBtn: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  manualT: { color: GREEN, fontFamily: F.bold, fontSize: 14 },
}));
