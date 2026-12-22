// Équipe d'une compagnie : agents d'embarquement (ajout par l'e-mail de leur compte Aliko Event, retrait). Les gestionnaires sont nommés par l'administration.
import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "../../lib/api";
import { Member, MyCompany } from "../../lib/company";
import { F, H } from "../../lib/fonts";
import { useI18n } from "../../lib/i18n";
import { Button, Chip, Field } from "../../lib/kit";
import { C, R, themed, useTheme } from "../../lib/theme";

export default function Equipe() {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  const [companies, setCompanies] = useState<MyCompany[] | null>(null);
  const [companyId, setCompanyId] = useState("");
  const [members, setMembers] = useState<Member[] | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ companies: MyCompany[] }>("/api/v1/transport/company/trips").then((r) => { setCompanies(r.companies); if (r.companies[0]) setCompanyId(r.companies[0].id); }).catch(() => setCompanies([]));
  }, []);
  const loadMembers = useCallback(async () => {
    if (!companyId) return;
    try { setMembers((await api<{ members: Member[] }>(`/api/v1/transport/company/agents?companyId=${companyId}`)).members); } catch { setMembers([]); }
  }, [companyId]);
  useEffect(() => { setMembers(null); loadMembers(); }, [loadMembers]);
  const back = () => (router.canGoBack() ? router.back() : router.replace("/compagnie"));

  async function add() {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) return Alert.alert(tr("E-mail invalide", "Invalid email"), tr("Saisissez l'e-mail du compte Aliko Event de l'agent.", "Enter the agent's Aliko Event account email."));
    setBusy(true);
    try { await api("/api/v1/transport/company/agents", { method: "POST", body: { companyId, email: e } }); setEmail(""); await loadMembers(); }
    catch (err) { Alert.alert(tr("Ajout impossible", "Could not add"), err instanceof Error ? err.message : "Erreur"); }
    finally { setBusy(false); }
  }

  function remove(m: Member) {
    Alert.alert(tr("Retirer cet agent ?", "Remove this agent?"), tr(`${m.name} ne pourra plus contrôler l'embarquement de cette compagnie.`, `${m.name} will no longer be able to check boarding for this company.`), [
      { text: tr("Annuler", "Cancel"), style: "cancel" },
      { text: tr("Retirer", "Remove"), style: "destructive", onPress: async () => {
        try { await api("/api/v1/transport/company/agents", { method: "DELETE", body: { companyId, userId: m.userId } }); await loadMembers(); }
        catch (err) { Alert.alert(tr("Action impossible", "Action failed"), err instanceof Error ? err.message : "Erreur"); }
      } },
    ]);
  }

  return (
    <View style={s.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retour", "Back")} style={s.hBtn}><Ionicons name="arrow-back" size={24} color={C.text} /></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.hTitle}>{tr("Équipe d'embarquement", "Boarding team")}</Text>
          <Text style={s.hSub}>{tr("Qui peut scanner les billets", "Who can scan tickets")}</Text>
        </View>
      </View>
      {!companies ? <ActivityIndicator color={C.primary} style={{ marginTop: 60 }} /> : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}>
          {companies.length > 1 && <View style={s.chips}>{companies.map((c) => <Chip key={c.id} label={c.name} selected={companyId === c.id} onPress={() => setCompanyId(c.id)} />)}</View>}
          <View style={s.card}>
            <Text style={s.h}>{tr("Ajouter un agent", "Add an agent")}</Text>
            <Text style={s.sub}>{tr("La personne doit d'abord créer son compte dans l'app. Elle verra ensuite « Embarquement » dans l'onglet Créer.", "The person must first create an account in the app. They will then see “Boarding” in the Create tab.")}</Text>
            <Field label={tr("E-mail de son compte", "Account email")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={200} />
            <Button label={tr("Ajouter l'agent", "Add agent")} onPress={add} busy={busy} />
          </View>
          <View style={s.card}>
            <Text style={s.h}>{tr("Équipe", "Team")}</Text>
            {!members && <ActivityIndicator color={C.primary} />}
            {members?.length === 0 && <Text style={s.sub}>{tr("Personne pour l'instant.", "Nobody yet.")}</Text>}
            {members?.map((m) => (
              <View key={m.userId + m.role} style={s.member}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.name} numberOfLines={1}>{m.name}</Text>
                  <Text style={s.sub} numberOfLines={1}>{m.email} · {m.role === "transport_company" ? tr("Gestionnaire", "Manager") : tr("Agent d'embarquement", "Boarding agent")}</Text>
                </View>
                {m.role === "boarding_agent" && (
                  <Pressable onPress={() => remove(m)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr("Retirer", "Remove")} style={s.del}><Ionicons name="trash-outline" size={20} color={C.bad} /></Pressable>
                )}
              </View>
            ))}
          </View>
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 12, borderWidth: 1, borderColor: C.border },
  h: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 12, lineHeight: 17 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  member: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  del: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: R.field, backgroundColor: C.card2 },
}));
