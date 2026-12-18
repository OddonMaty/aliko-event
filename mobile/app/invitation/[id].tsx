import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { api, Guest, Rsvp, STATUS_LABEL } from "../../lib/api";
import { openWeb } from "../../lib/data";
import { C, R, themed, useTheme } from "../../lib/theme";
import { Button, Card, fmtDate, Pill } from "../../lib/ui";

interface Detail {
  invitation: { id: string; url: string; status: string; title: string; subtitle: string; date: string | null; guestLimit: number; tier: string };
  guests: Guest[];
  rsvps: Rsvp[];
}

const ATT: Record<string, string> = { yes: "Présent", no: "Absent", maybe: "Peut-être" };
const ATT_TONE: Record<string, "ok" | "muted"> = { yes: "ok", no: "muted", maybe: "muted" };

export default function InvitationScreen() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [names, setNames] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setD(await api<Detail>(`/api/v1/invitations/${id}`));
    } catch (e) {
      Alert.alert("Erreur", e instanceof Error ? e.message : "Erreur");
    }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function addGuests() {
    const list = names.split(/[\n,]/).map((n) => n.trim()).filter(Boolean);
    if (!list.length) return;
    setBusy(true);
    try {
      await api(`/api/invitations/${id}/guests`, { method: "POST", body: { names: list, partyType: "single" } });
      setNames("");
      await load();
    } catch (e) {
      Alert.alert("Impossible d'ajouter", e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  }

  if (!d) return <View style={s.center}><Stack.Screen options={{ title: "Invitation" }} /><ActivityIndicator color={C.gold} /></View>;
  const inv = d.invitation;
  const present = d.rsvps.filter((r) => r.attendance === "yes").reduce((n, r) => n + r.party_size, 0);

  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.gold} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: inv.title || "Invitation" }} />

      <View style={{ gap: 4 }}>
        <View style={s.titleRow}>
          <Text style={s.h1} numberOfLines={2}>{inv.title}</Text>
          <Pill label={STATUS_LABEL[inv.status] ?? inv.status} tone={inv.status === "published" ? "ok" : "muted"} />
        </View>
        {!!inv.subtitle && <Text style={s.m} numberOfLines={2}>{inv.subtitle}</Text>}
        <View style={s.dateRow}>
          <Ionicons name="calendar-outline" size={14} color={C.muted} />
          <Text style={s.m}>{fmtDate(inv.date)}</Text>
        </View>
      </View>

      <View style={s.stats}>
        <Stat value={d.rsvps.length} label="Réponses" />
        <Stat value={present} label="Présents" />
        <Stat value={`${d.guests.length}/${inv.guestLimit}`} label="Invités" />
      </View>

      <View style={s.btnRow}>
        <Button label="Modifier" onPress={() => openWeb(`/tableau-de-bord/${id}`, "Modifier")} style={{ flex: 1 }} />
        {inv.status === "published" && (
          <Button label="Partager" variant="ghost" onPress={() => Share.share({ message: `Vous êtes invité(e) : ${inv.url}` })} style={{ flex: 1 }} />
        )}
      </View>

      <Text style={s.h2}>Ajouter des invités</Text>
      <TextInput
        style={s.input}
        multiline
        placeholder="Un nom par ligne ou séparés par des virgules"
        placeholderTextColor={C.muted}
        value={names}
        onChangeText={setNames}
      />
      <Button label={busy ? "Ajout…" : "Ajouter"} variant="ghost" onPress={addGuests} disabled={busy || !names.trim()} />

      <Text style={s.h2}>Invités ({d.guests.length})</Text>
      {d.guests.length === 0 && <Text style={s.m}>Aucun invité nommé pour le moment.</Text>}
      {d.guests.map((g) => (
        <Card key={g.id} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>{g.name}</Text>
            <Text style={s.m} numberOfLines={1}>{g.attendance ? ATT[g.attendance] : "Sans réponse"}{g.checkedIn ? " · entré(e)" : ""}</Text>
          </View>
          <Pressable style={s.icon} hitSlop={8} accessibilityLabel="Envoyer le lien" onPress={() => Share.share({ message: `${g.name}, voici votre invitation personnelle : ${g.link}` })}>
            <Ionicons name="paper-plane-outline" size={20} color={C.gold} />
          </Pressable>
          <Pressable style={s.icon} hitSlop={8} accessibilityLabel="Copier le lien" onPress={async () => { await Clipboard.setStringAsync(g.link); Alert.alert("Lien copié"); }}>
            <Ionicons name="copy-outline" size={20} color={C.gold} />
          </Pressable>
        </Card>
      ))}

      <Text style={s.h2}>Réponses ({d.rsvps.length})</Text>
      {d.rsvps.length === 0 && <Text style={s.m}>Aucune réponse pour le moment.</Text>}
      {d.rsvps.map((r) => (
        <Card key={r.id} style={{ gap: 4 }}>
          <View style={s.titleRow}>
            <Text style={[s.name, { flex: 1 }]} numberOfLines={1}>{r.name}</Text>
            <Pill label={`${ATT[r.attendance] ?? r.attendance}${r.attendance !== "no" ? ` · ${r.party_size}` : ""}`} tone={ATT_TONE[r.attendance] ?? "muted"} />
          </View>
          {!!r.drink && <Text style={s.m}>Boisson : {r.drink}</Text>}
          {!!r.phone && <Text style={s.m}>{r.phone}</Text>}
          {!!r.message && <Text style={s.m}>« {r.message} »</Text>}
        </Card>
      ))}
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statV}>{value}</Text>
      <Text style={s.statL} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, justifyContent: "center" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  h1: { flex: 1, color: C.text, fontSize: 20, fontWeight: "700" },
  h2: { color: C.text, fontSize: 15, fontWeight: "700", marginTop: 6 },
  m: { color: C.muted, fontSize: 12 },
  stats: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.card, paddingVertical: 10, alignItems: "center" },
  statV: { color: C.gold, fontSize: 18, fontWeight: "700" },
  statL: { color: C.muted, fontSize: 11, marginTop: 2 },
  btnRow: { flexDirection: "row", gap: 10 },
  input: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: R.btn, padding: 12, color: C.text, minHeight: 64, textAlignVertical: "top" },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { color: C.text, fontSize: 14, fontWeight: "600" },
  icon: { padding: 6 },
}));
