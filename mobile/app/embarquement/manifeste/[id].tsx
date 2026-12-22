// Manifeste passagers d'un départ : liste (nom, classe, pièce d'identité, embarqué ou non), consultable sans connexion.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BoardingManifest, downloadBoardingManifest, loadBoardingManifest, loadBoardingQueue } from "../../../lib/boarding-store";
import { F, H } from "../../../lib/fonts";
import { useI18n } from "../../../lib/i18n";
import { Button } from "../../../lib/kit";
import { C, R, themed, useTheme } from "../../../lib/theme";
import { hhmm, ID_TYPES } from "../../../lib/transport";

export default function Manifeste() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [m, setM] = useState<BoardingManifest | null>(null);
  const [queued, setQueued] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const local = useCallback(async () => {
    const [man, q] = await Promise.all([loadBoardingManifest(String(id)), loadBoardingQueue(String(id))]);
    setM(man);
    setQueued(new Set(q.map((x) => x.code)));
  }, [id]);
  const refresh = useCallback(async () => {
    setBusy(true);
    setNote("");
    try { setM(await downloadBoardingManifest(String(id))); }
    catch (e) { setNote((e as { status?: number }).status && e instanceof Error ? e.message : tr("Pas de réseau : manifeste enregistré affiché.", "No network: showing the saved manifest.")); }
    finally { setBusy(false); }
  }, [id, tr]);
  useEffect(() => { local().then(refresh); }, [local, refresh]);

  const list = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (m?.passengers ?? []).filter((p) => !f || p.name.toLowerCase().includes(f) || p.idNumber.toLowerCase().includes(f) || p.code.toLowerCase().includes(f));
  }, [m, filter]);
  const boarded = (m?.passengers ?? []).filter((p) => p.boarded || queued.has(p.code)).length;
  const idLabel = (id: string) => { const x = ID_TYPES.find((i) => i.id === id); return x ? tr(x.fr, x.en) : tr("Pièce", "ID"); };
  const back = () => (router.canGoBack() ? router.back() : router.replace("/embarquement"));

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Manifeste passagers", "Passenger manifest")}</Text>
          <Text style={s.hSub} numberOfLines={1}>{m ? `${m.trip.fromCity} → ${m.trip.toCity} · ${hhmm(m.trip.departsAt)} · ${m.trip.vessel}` : "…"}</Text>
        </View>
        <Pressable onPress={refresh} disabled={busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Actualiser", "Refresh")} style={s.hBtn}>
          {busy ? <ActivityIndicator color={C.primary} /> : <Ionicons name="refresh" size={22} color={C.primary} />}
        </Pressable>
      </View>

      {!m && !busy ? (
        <View style={s.empty}>
          <Text style={s.emptyT}>{tr("Manifeste indisponible", "Manifest unavailable")}</Text>
          <Text style={s.sub}>{note || tr("Connectez-vous une fois pour le télécharger.", "Connect once to download it.")}</Text>
          <Button label={tr("Réessayer", "Try again")} onPress={refresh} />
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(p) => p.code}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: insets.bottom + 24 }}
          ListHeaderComponent={
            <View style={{ gap: 10, marginBottom: 6 }}>
              <View style={s.stats}>
                <Text style={s.statN}>{boarded} / {m?.passengers.length ?? 0}</Text>
                <Text style={s.statL}>{tr("passagers embarqués", "passengers boarded")}</Text>
              </View>
              {!!note && <Text style={s.note}>{note}</Text>}
              <TextInput value={filter} onChangeText={setFilter} placeholder={tr("Chercher un nom, une pièce ou un code", "Search a name, ID or code")} placeholderTextColor={C.muted} style={s.search} autoCorrect={false} />
            </View>
          }
          ListEmptyComponent={<Text style={[s.sub, { textAlign: "center", marginTop: 20 }]}>{m ? tr("Aucun passager.", "No passengers.") : ""}</Text>}
          renderItem={({ item: p }) => {
            const on = p.boarded || queued.has(p.code);
            return (
              <View style={s.row}>
                <View style={[s.avatar, on && { backgroundColor: C.primary }]}><Ionicons name={on ? "checkmark" : "person-outline"} size={20} color={on ? C.onPrimary : C.primary} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.name} numberOfLines={1}>{p.name}</Text>
                  <Text style={s.sub} numberOfLines={1}>{p.className} · {idLabel(p.idType)} {p.idNumber}</Text>
                </View>
                <Text style={[s.badge, on && { color: C.onPrimary, backgroundColor: C.primary }]}>{on ? tr("Embarqué", "Boarded") : tr("Attendu", "Expected")}</Text>
              </View>
            );
          }}
        />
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
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 30 },
  emptyT: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  stats: { backgroundColor: C.card2, borderRadius: R.card, padding: 16, alignItems: "center", gap: 2 },
  statN: { color: C.primary, fontFamily: H.extrabold, fontSize: 30 },
  statL: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  note: { color: C.muted, fontFamily: F.medium, fontSize: 12 },
  search: { height: 48, borderRadius: R.field, backgroundColor: C.field, color: C.text, fontFamily: F.regular, fontSize: 15, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.card2, alignItems: "center", justifyContent: "center" },
  name: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  badge: { color: C.muted, backgroundColor: C.card2, fontFamily: F.semibold, fontSize: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, overflow: "hidden" },
}));
