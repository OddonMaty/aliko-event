// Feuilles du bas de l'écran « Invités et réponses » : ajouter des invités, gérer un invité.
import { Ionicons } from "@expo/vector-icons";
import { ReactNode, useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Guest } from "../api";
import { F, H } from "../fonts";
import { useI18n } from "../i18n";
import { Button, Chip, Field } from "../kit";
import { C, R, themed, useTheme } from "../theme";

export type PartyType = "single" | "couple";

function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useTheme();
  const { t: tr } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.fill}>
        <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel={tr("Fermer", "Close")} />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={s.grab} />
          <View style={s.head}>
            <Text style={s.title} numberOfLines={1}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("Fermer", "Close")} style={s.close}>
              <Ionicons name="close" size={22} color={C.text} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 4 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function PartyChips({ value, onChange }: { value: PartyType; onChange: (v: PartyType) => void }) {
  const { t: tr } = useI18n();
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Chip label={tr("Seul(e)", "Single")} selected={value === "single"} onPress={() => onChange("single")} />
      <Chip label={tr("En couple (2 pers.)", "Couple (2 people)")} selected={value === "couple"} onPress={() => onChange("couple")} />
    </View>
  );
}

/** Ajout de plusieurs invités d'un coup : un nom par ligne. */
export function AddGuestsSheet({ visible, onClose, onAdd, left }: { visible: boolean; onClose: () => void; onAdd: (names: string[], party: PartyType) => Promise<boolean>; left: number }) {
  const { t: tr } = useI18n();
  const [text, setText] = useState("");
  const [party, setParty] = useState<PartyType>("single");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setText(""); setParty("single"); } }, [visible]);

  const names = text.split(/[\n,;]/).map((n) => n.trim()).filter(Boolean);
  async function submit() {
    if (!names.length || busy) return;
    setBusy(true);
    const ok = await onAdd(names, party);
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={tr("Ajouter des invités", "Add guests")}>
      <Field
        label={tr("Noms", "Names")}
        hint={tr(`Un nom par ligne. Il reste ${left} place${left > 1 ? "s" : ""}.`, `One name per line. ${left} spot${left === 1 ? "" : "s"} left.`)}
        multiline
        autoCapitalize="words"
        placeholder={tr("Marie Kavira\nPatient Mwamba", "Marie Kavira\nPatient Mwamba")}
        value={text}
        onChangeText={setText}
        style={{ minHeight: 130 }}
      />
      <View style={{ gap: 6 }}>
        <Text style={s.label}>{tr("Type d'invité", "Guest type")}</Text>
        <PartyChips value={party} onChange={setParty} />
      </View>
      <Button
        label={names.length > 1 ? tr(`Ajouter ${names.length} invités`, `Add ${names.length} guests`) : tr("Ajouter l'invité", "Add guest")}
        onPress={submit}
        disabled={!names.length}
        busy={busy}
      />
    </Sheet>
  );
}

/** Actions sur un invité : envoyer son lien personnel, le copier, le renommer, changer son type, le retirer. */
export function GuestSheet({ guest, onClose, onWhatsApp, onShare, onCopy, onSave, onDelete }: {
  guest: Guest | null;
  onClose: () => void;
  onWhatsApp: (g: Guest) => void;
  onShare: (g: Guest) => void;
  onCopy: (g: Guest) => void;
  onSave: (g: Guest, patch: { name?: string; partyType?: PartyType }) => Promise<boolean>;
  onDelete: (g: Guest) => void;
}) {
  const { t: tr } = useI18n();
  const [name, setName] = useState("");
  const [party, setParty] = useState<PartyType>("single");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (guest) { setName(guest.name); setParty(guest.partyType === "couple" ? "couple" : "single"); }
  }, [guest]);

  const dirty = !!guest && (name.trim() !== guest.name || party !== (guest.partyType === "couple" ? "couple" : "single"));
  async function save() {
    if (!guest || !dirty || busy) return;
    setBusy(true);
    const patch: { name?: string; partyType?: PartyType } = {};
    if (name.trim() !== guest.name) patch.name = name.trim();
    if (party !== (guest.partyType === "couple" ? "couple" : "single")) patch.partyType = party;
    const ok = await onSave(guest, patch);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Sheet visible={!!guest} onClose={onClose} title={guest?.name ?? ""}>
      {guest && (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Action icon="logo-whatsapp" label="WhatsApp" onPress={() => onWhatsApp(guest)} primary />
            <Action icon="share-outline" label={tr("Partager", "Share")} onPress={() => onShare(guest)} />
            <Action icon="copy-outline" label={tr("Copier", "Copy")} onPress={() => onCopy(guest)} />
          </View>
          <Field label={tr("Nom", "Name")} value={name} onChangeText={setName} autoCapitalize="words" />
          <View style={{ gap: 6 }}>
            <Text style={s.label}>{tr("Type d'invité", "Guest type")}</Text>
            <PartyChips value={party} onChange={setParty} />
          </View>
          <Button label={tr("Enregistrer", "Save")} onPress={save} disabled={!dirty || name.trim().length < 2} busy={busy} />
          <Pressable onPress={() => onDelete(guest)} accessibilityRole="button" style={s.del}>
            <Ionicons name="trash-outline" size={18} color={C.bad} />
            <Text style={{ color: C.bad, fontFamily: F.bold, fontSize: 14 }}>{tr("Retirer cet invité", "Remove this guest")}</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

function Action({ icon, label, onPress, primary }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; primary?: boolean }) {
  useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [s.act, primary && { backgroundColor: C.primary }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={22} color={primary ? C.onPrimary : C.primary} />
      <Text style={{ color: primary ? C.onPrimary : C.primary, fontFamily: F.bold, fontSize: 12 }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const s = themed(() => StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, maxHeight: "88%", gap: 12 },
  grab: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: C.border },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, color: C.text, fontFamily: H.bold, fontSize: 18 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: C.card2 },
  label: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  act: { flex: 1, minHeight: 64, borderRadius: R.btn, borderWidth: 1.5, borderColor: C.primary, alignItems: "center", justifyContent: "center", gap: 4 },
  del: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
}));
