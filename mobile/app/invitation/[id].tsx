import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, Text, TextInput, Pressable, View } from "react-native";

import { api, Guest, Rsvp, STATUS_LABEL, webUrl } from "../../lib/api";
import { C } from "../../lib/theme";

interface Detail {
  invitation: { id: string; url: string; status: string; title: string; subtitle: string; date: string | null; guestLimit: number; tier: string };
  guests: Guest[];
  rsvps: Rsvp[];
}

const ATT: Record<string, string> = { yes: "Présent", no: "Absent", maybe: "Peut-être" };

export default function InvitationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<Detail | null>(null);
  const [names, setNames] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setD(await api<Detail>(`/api/m/invitations/${id}`));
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

  async function openWeb(path: string, title: string) {
    router.push({ pathname: "/web", params: { url: await webUrl(path), title } });
  }

  if (!d) return <View style={s.center}><ActivityIndicator color={C.gold} /></View>;
  const inv = d.invitation;
  const yes = d.rsvps.filter((r) => r.attendance === "yes").reduce((n, r) => n + r.party_size, 0);

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View>
        <Text style={s.h1}>{inv.title}</Text>
        {!!inv.subtitle && <Text style={s.muted}>{inv.subtitle}</Text>}
        <Text style={s.muted}>{inv.date ?? "Date à définir"} · {STATUS_LABEL[inv.status] ?? inv.status}</Text>
      </View>

      <View style={s.row}>
        <Stat label="Réponses" value={d.rsvps.length} />
        <Stat label="Personnes présentes" value={yes} />
        <Stat label="Invités" value={`${d.guests.length}/${inv.guestLimit}`} />
      </View>

      <Pressable style={s.primary} onPress={() => openWeb(`/tableau-de-bord/${id}`, "Modifier")}>
        <Text style={s.primaryT}>Modifier / publier</Text>
      </Pressable>
      {inv.status === "published" && (
        <Pressable style={s.ghost} onPress={() => Share.share({ message: `Vous êtes invité(e) : ${inv.url}` })}>
          <Text style={s.ghostT}>Partager le lien général</Text>
        </Pressable>
      )}

      <Text style={s.h2}>Ajouter des invités</Text>
      <TextInput style={[s.input, { minHeight: 72 }]} multiline placeholder="Un nom par ligne (ou séparés par des virgules)" placeholderTextColor={C.muted} value={names} onChangeText={setNames} />
      <Pressable style={[s.ghost, busy && { opacity: 0.6 }]} onPress={addGuests} disabled={busy}>
        <Text style={s.ghostT}>{busy ? "Ajout…" : "Ajouter"}</Text>
      </Pressable>

      <Text style={s.h2}>Invités ({d.guests.length})</Text>
      {d.guests.length === 0 && <Text style={s.muted}>Aucun invité nommé pour le moment.</Text>}
      {d.guests.map((g) => (
        <View key={g.id} style={s.card}>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{g.name}</Text>
            <Text style={s.muted}>{g.attendance ? ATT[g.attendance] : "Sans réponse"}{g.checkedIn ? " · entré(e)" : ""}</Text>
          </View>
          <Pressable onPress={() => Share.share({ message: `${g.name}, voici votre invitation personnelle : ${g.link}` })}><Text style={s.act}>Envoyer</Text></Pressable>
          <Pressable onPress={async () => { await Clipboard.setStringAsync(g.link); Alert.alert("Lien copié"); }}><Text style={s.act}>Copier</Text></Pressable>
        </View>
      ))}

      <Text style={s.h2}>Réponses ({d.rsvps.length})</Text>
      {d.rsvps.length === 0 && <Text style={s.muted}>Aucune réponse pour le moment.</Text>}
      {d.rsvps.map((r) => (
        <View key={r.id} style={s.card}>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{r.name} · {ATT[r.attendance] ?? r.attendance}{r.attendance !== "no" ? ` (${r.party_size})` : ""}</Text>
            {!!r.drink && <Text style={s.muted}>Boisson : {r.drink}</Text>}
            {!!r.phone && <Text style={s.muted}>{r.phone}</Text>}
            {!!r.message && <Text style={s.muted}>« {r.message} »</Text>}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={s.stat}>
      <Text style={s.statV}>{value}</Text>
      <Text style={s.statL}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, justifyContent: "center" },
  h1: { color: C.text, fontSize: 22, fontWeight: "700" },
  h2: { color: C.gold, fontSize: 15, fontWeight: "600", marginTop: 8 },
  muted: { color: C.muted, fontSize: 12, marginTop: 2 },
  row: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 12, padding: 10, alignItems: "center" },
  statV: { color: C.text, fontSize: 18, fontWeight: "700" },
  statL: { color: C.muted, fontSize: 10, marginTop: 2, textAlign: "center" },
  primary: { backgroundColor: C.gold, borderRadius: 12, padding: 14, alignItems: "center" },
  primaryT: { color: C.bg, fontWeight: "700" },
  ghost: { borderColor: C.gold, borderWidth: 1, borderRadius: 12, padding: 12, alignItems: "center" },
  ghostT: { color: C.gold, fontWeight: "600" },
  input: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 12, padding: 12, color: C.text },
  card: { backgroundColor: C.card, borderColor: C.border, borderWidth: 1, borderRadius: 12, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { color: C.text, fontWeight: "600" },
  act: { color: C.gold, fontSize: 12 },
});
