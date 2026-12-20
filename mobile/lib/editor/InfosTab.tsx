import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { F } from "../fonts";
import { Field } from "../kit";
import { C, R, themed, useTheme } from "../theme";
import { PickRow } from "./pickers";
import { Content, EditData, TFn, toIso } from "./types";

export function InfosTab({ content, set, data, tr, onPreview }: { content: Content; set: (p: Partial<Content>) => void; data: EditData; tr: TFn; onPreview: () => void }) {
  useTheme();
  const langs: { id: "fr" | "en" | "sw"; label: string }[] = [{ id: "fr", label: "Français" }, { id: "en", label: "English" }, { id: "sw", label: "Kiswahili" }];
  const lang = content.lang ?? "fr";
  return (
    <View style={{ gap: 16 }}>
      <View style={s.previewRow}>
        <View style={{ flex: 1, gap: 8, justifyContent: "center" }}>
          <Text style={s.hint}>{tr("Vos modifications sont enregistrées automatiquement. Ouvrez l'aperçu pour voir l'invitation telle que vos invités la recevront.", "Your changes are saved automatically. Open the preview to see the invitation as your guests will receive it.")}</Text>
          <Pressable onPress={onPreview} style={s.seeBtn} accessibilityRole="button"><Text style={s.seeT}>{tr("Voir l'aperçu", "View preview")}</Text></Pressable>
        </View>
      </View>

      <Field label={tr("Noms affichés", "Names shown")} value={content.title} onChangeText={(v) => set({ title: v })} maxLength={80} placeholder={tr("Ex. Sarah & David", "e.g. Sarah & David")}
        error={data.sampleTitles.includes(content.title.trim()) ? tr("C'est le titre d'exemple : remplacez-le par vos noms avant de payer.", "This is the sample title: replace it with your names before paying.") : undefined} />
      <Field label={tr("Sous-titre", "Subtitle")} value={content.subtitle} onChangeText={(v) => set({ subtitle: v })} maxLength={120} />
      <View style={{ gap: 4 }}>
        <Field label={tr("Message d'accueil", "Welcome message")} value={content.message} onChangeText={(v) => set({ message: v })} maxLength={600} multiline />
        <Text style={s.counter}>{content.message.length}/600</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <PickRow label={tr("Date", "Date")} value={content.date} placeholder={tr("Choisir", "Choose")} mode="date" icon="calendar-outline" min={new Date(toIso(new Date()) + "T00:00:00")} onChange={(v) => set({ date: v })} />
        <PickRow label={tr("Heure", "Time")} value={content.time} placeholder="18:00" mode="time" icon="time-outline" onChange={(v) => set({ time: v })} />
      </View>

      <Field label={tr("Lieu", "Venue")} value={content.venueName} onChangeText={(v) => set({ venueName: v })} maxLength={100} placeholder={tr("Nom de la salle ou du lieu", "Venue name")} />
      <Field label={tr("Adresse", "Address")} value={content.address} onChangeText={(v) => set({ address: v })} maxLength={200} />
      {data.sections.map && (
        <Field label={tr("Lien de la carte", "Map link")} value={content.mapUrl} onChangeText={(v) => set({ mapUrl: v.trim() })} maxLength={400} autoCapitalize="none" keyboardType="url"
          hint={tr("Google Maps, OpenStreetMap ou Waze.", "Google Maps, OpenStreetMap or Waze.")} />
      )}
      <Field label={tr("Tenue souhaitée", "Dress code")} value={content.dressCode} onChangeText={(v) => set({ dressCode: v })} maxLength={80} />
      <Field label={tr("Téléphone de contact", "Contact phone")} value={content.contactPhone} onChangeText={(v) => set({ contactPhone: v })} maxLength={30} keyboardType="phone-pad" />

      <View style={{ gap: 6 }}>
        <Text style={s.label}>{tr("Langue de l'invitation", "Invitation language")}</Text>
        <View style={s.seg}>
          {langs.map((l) => (
            <Pressable key={l.id} onPress={() => set({ lang: l.id })} style={[s.segItem, lang === l.id && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: lang === l.id }}>
              <Text style={[s.segT, lang === l.id && { color: C.onPrimary }]}>{l.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={s.opts}>
        <Opt label={tr("Réponses des invités (RSVP)", "Guest replies (RSVP)")} value={content.rsvpEnabled} onChange={(v) => set({ rsvpEnabled: v })} />
        {data.sections.guestbook && <Opt label={tr("Livre d'or", "Guestbook")} value={content.guestbookEnabled} onChange={(v) => set({ guestbookEnabled: v })} />}
        {data.sections.map && <Opt label={tr("Afficher la carte", "Show the map")} value={content.showMap} onChange={(v) => set({ showMap: v })} />}
      </View>
    </View>
  );
}

function Opt({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.opt}>
      <Text style={s.optT}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: C.border }} thumbColor="#FFFFFF" />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  previewRow: { flexDirection: "row", gap: 14, backgroundColor: C.card, borderRadius: R.card, padding: 12, borderWidth: 1, borderColor: C.border },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  seeBtn: { alignSelf: "flex-start", backgroundColor: C.card2, borderRadius: R.pill, paddingHorizontal: 16, paddingVertical: 8 },
  seeT: { color: C.primary, fontFamily: F.bold, fontSize: 13 },
  counter: { color: C.muted, fontFamily: F.regular, fontSize: 12, textAlign: "right" },
  label: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  seg: { flexDirection: "row", backgroundColor: C.card2, borderRadius: R.btn, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: R.btn - 4, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: C.primary },
  segT: { color: C.text, fontFamily: F.medium, fontSize: 13 },
  opts: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14 },
  opt: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52, gap: 10 },
  optT: { color: C.text, fontFamily: F.medium, fontSize: 14, flex: 1 },
}));
