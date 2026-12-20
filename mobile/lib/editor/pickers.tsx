// Sélecteurs de date et d'heure (fenêtre native Android ; roulette sous iOS).
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { F } from "../fonts";
import { C, R, themed, useTheme } from "../theme";
import { fromHm, fromIso, toHm, toIso } from "./types";

export function PickRow({ label, value, placeholder, mode, onChange, min, icon }: {
  label: string; value: string; placeholder: string; mode: "date" | "time"; onChange: (v: string) => void; min?: Date; icon: "calendar-outline" | "time-outline";
}) {
  useTheme();
  const [ios, setIos] = useState(false);
  const current = mode === "date" ? (value ? fromIso(value) : new Date()) : fromHm(value || "18:00");
  const apply = (d: Date) => onChange(mode === "date" ? toIso(d) : toHm(d));
  function open() {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: current, mode, is24Hour: true, minimumDate: mode === "date" ? min : undefined,
        onChange: (e, d) => { if (e.type === "set" && d) apply(d); },
      });
    } else setIos((v) => !v);
  }
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable onPress={open} style={s.box} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={[s.val, !value && { color: C.muted }]} numberOfLines={1}>{value || placeholder}</Text>
        <Ionicons name={icon} size={20} color={C.muted} />
      </Pressable>
      {Platform.OS === "ios" && ios && (
        <DateTimePicker value={current} mode={mode} display="spinner" is24Hour minimumDate={mode === "date" ? min : undefined} onChange={(_, d) => { if (d) apply(d); }} />
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  label: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  box: { minHeight: 48, borderRadius: R.field, borderWidth: 1, borderColor: C.field, backgroundColor: C.card, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  val: { color: C.text, fontFamily: F.regular, fontSize: 15, flex: 1 },
}));
