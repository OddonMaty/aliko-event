import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { F } from "../fonts";
import { Chip } from "../kit";
import { C, R, themed, useTheme } from "../theme";
import { PickRow } from "./pickers";
import { Content, EditData, Step, TFn, TierEdit } from "./types";

export function ProgramTab({ content, set, data, tier, tr, goPlan }: { content: Content; set: (p: Partial<Content>) => void; data: EditData; tier: TierEdit; tr: TFn; goPlan: () => void }) {
  useTheme();
  const steps = content.program;
  const setSteps = (list: Step[]) => set({ program: list });
  const upd = (i: number, p: Partial<Step>) => setSteps(steps.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const next = steps.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setSteps(next);
  };
  const locked = tier.maxProgram === 0;
  const full = steps.length >= tier.maxProgram;

  const toggleDrink = (d: string) => {
    const has = content.drinks.includes(d);
    if (!has && content.drinks.length >= data.drinks.max) return;
    set({ drinks: has ? content.drinks.filter((x) => x !== d) : [...content.drinks, d] });
  };

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Text style={s.h}>{tr("Déroulé de la journée", "Order of the day")}</Text>
        <Text style={s.hint}>{tr("Ajoutez les grandes étapes : cérémonie, repas, danse…", "Add the main steps: ceremony, meal, dancing…")}</Text>
      </View>

      {locked ? (
        <Pressable onPress={goPlan} style={s.lock} accessibilityRole="button">
          <Ionicons name="lock-closed" size={20} color={C.accentText} />
          <Text style={s.lockT}>{tr("Le programme est disponible à partir de la formule Standard.", "The program is available from the Standard plan.")}</Text>
          <Text style={s.lockLink}>{tr("Changer de formule", "Change plan")}</Text>
        </Pressable>
      ) : (
        <>
          {steps.map((st, i) => (
            <View key={i} style={s.step}>
              <View style={s.stepTop}>
                <View style={{ width: 130 }}>
                  <PickRow label={tr("Heure", "Time")} value={st.time} placeholder="--:--" mode="time" icon="time-outline" onChange={(v) => upd(i, { time: v })} />
                </View>
                <View style={s.actions}>
                  <Pressable onPress={() => move(i, -1)} hitSlop={8} accessibilityLabel={tr("Monter", "Move up")}><Ionicons name="chevron-up" size={22} color={i === 0 ? C.border : C.muted} /></Pressable>
                  <Pressable onPress={() => move(i, 1)} hitSlop={8} accessibilityLabel={tr("Descendre", "Move down")}><Ionicons name="chevron-down" size={22} color={i === steps.length - 1 ? C.border : C.muted} /></Pressable>
                  <Pressable onPress={() => setSteps(steps.filter((_, k) => k !== i))} hitSlop={8} accessibilityLabel={tr("Supprimer", "Delete")}><Ionicons name="trash-outline" size={21} color={C.bad} /></Pressable>
                </View>
              </View>
              <TextInput
                value={st.label} onChangeText={(v) => upd(i, { label: v })} maxLength={80}
                placeholder={tr("Ex. Cérémonie à l'église", "e.g. Church ceremony")} placeholderTextColor={C.muted} style={s.input}
                accessibilityLabel={tr("Étape", "Step")}
              />
            </View>
          ))}
          <Pressable
            onPress={() => !full && setSteps([...steps, { time: "", label: "" }])}
            style={[s.add, full && { opacity: 0.5 }]} accessibilityRole="button"
          >
            <Ionicons name="add-circle-outline" size={20} color={C.primary} />
            <Text style={s.addT}>{full ? tr(`Maximum ${tier.maxProgram} étapes pour cette formule`, `Maximum ${tier.maxProgram} steps for this plan`) : tr("Ajouter une étape", "Add a step")}</Text>
          </Pressable>
        </>
      )}

      {data.sections.drinks && (
        <View style={{ gap: 10 }}>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.h}>{tr("Boissons et repas", "Drinks and meals")}</Text>
              <Text style={s.hint}>{tr("Vos invités choisissent leur boisson en répondant.", "Guests pick a drink when they reply.")}</Text>
            </View>
            <Switch value={content.drinksEnabled} onValueChange={(v) => set({ drinksEnabled: v })} trackColor={{ true: C.primary, false: C.border }} thumbColor="#FFFFFF" />
          </View>
          {content.drinksEnabled && (
            <View style={s.chips}>
              {data.drinks.presets.map((d) => <Chip key={d} label={d} selected={content.drinks.includes(d)} onPress={() => toggleDrink(d)} />)}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  step: { backgroundColor: C.card, borderRadius: R.card, borderWidth: 1, borderColor: C.border, padding: 12, gap: 10 },
  stepTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  actions: { flexDirection: "row", alignItems: "center", gap: 14, paddingBottom: 12 },
  input: { minHeight: 48, borderRadius: R.field, borderWidth: 1, borderColor: C.field, backgroundColor: C.bg, color: C.text, fontFamily: F.regular, fontSize: 15, paddingHorizontal: 14 },
  add: { minHeight: 52, borderRadius: R.btn, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12 },
  addT: { color: C.primary, fontFamily: F.bold, fontSize: 14, flexShrink: 1, textAlign: "center" },
  lock: { backgroundColor: "#FFF6DD", borderRadius: R.card, padding: 14, gap: 6, alignItems: "flex-start" },
  lockT: { color: "#4D3A00", fontFamily: F.medium, fontSize: 14 },
  lockLink: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
