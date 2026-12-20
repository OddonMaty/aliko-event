import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { F } from "../fonts";
import { Chip } from "../kit";
import { C, R, themed, useTheme } from "../theme";
import { LivePreview } from "./Preview";
import { Content, EditData, money, TFn, TierEdit, TierId } from "./types";

export function PlanTab({ data, content, tier, guests, currency, setCurrency, onPlan, slug, setSlug, tr, onFull, canChangePlan, refresh }: {
  data: EditData; content: Content; tier: TierEdit; guests: number; currency: "USD" | "CDF"; setCurrency: (c: "USD" | "CDF") => void;
  onPlan: (t: TierId, g: number) => void; slug: string; setSlug: (s: string) => void; tr: TFn; onFull: () => void; canChangePlan: boolean; refresh: () => Promise<unknown>;
}) {
  useTheme();
  const host = data.invitation.url.replace(/\/i\/[^/]*$/, "/i/");
  return (
    <View style={{ gap: 18 }}>
      <LivePreview id={data.invitation.id} refresh={refresh} tr={tr} />
      <Pressable onPress={onFull} style={s.full} accessibilityRole="button">
        <Ionicons name="expand-outline" size={18} color={C.primary} />
        <Text style={s.fullT}>{tr("Ouvrir en plein écran", "Open full screen")}</Text>
      </Pressable>

      {canChangePlan && (
        <>
          <View style={s.curRow}>
            <Text style={s.h}>{tr("Formule", "Plan")}</Text>
            <View style={s.cur}>
              {(["USD", "CDF"] as const).map((c) => (
                <Pressable key={c} onPress={() => setCurrency(c)} style={[s.curItem, currency === c && s.curOn]} accessibilityRole="button" accessibilityState={{ selected: currency === c }}>
                  <Text style={[s.curT, currency === c && { color: C.onPrimary }]}>{c === "USD" ? "$ USD" : "FC CDF"}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {data.tiers.map((t) => {
            const on = t.id === tier.id;
            return (
              <Pressable key={t.id} onPress={() => onPlan(t.id, guests)} style={[s.plan, on && s.planOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <View style={[s.radio, on && s.radioOn]}>{on && <View style={s.dot} />}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={s.planTop}>
                    <Text style={s.planName}>{t.label}</Text>
                    <Text style={s.planPrice}>{money(t.prices[String(guests)] ?? t.prices[String(data.guestLimits[0])], currency)}</Text>
                  </View>
                  <Text style={s.hint}>{t.blurb}</Text>
                  <Text style={s.meta}>
                    {tr(`${t.maxPhotos} photo(s)`, `${t.maxPhotos} photo(s)`)}
                    {t.maxProgram ? ` · ${tr(`programme (${t.maxProgram} étapes)`, `program (${t.maxProgram} steps)`)}` : ""}
                    {t.music ? ` · ${tr("musique", "music")}` : ""}
                    {t.customSlug ? ` · ${tr("lien personnalisé", "custom link")}` : ""}
                  </Text>
                </View>
              </Pressable>
            );
          })}

          <View style={{ gap: 8 }}>
            <Text style={s.h}>{tr("Nombre d'invités", "Number of guests")}</Text>
            <View style={s.chips}>
              {data.guestLimits.map((g) => <Chip key={g} label={String(g)} selected={g === guests} onPress={() => onPlan(tier.id, g)} />)}
            </View>
          </View>
        </>
      )}

      {tier.customSlug && (
        <View style={{ gap: 6 }}>
          <Text style={s.h}>{tr("Adresse de votre invitation", "Your invitation address")}</Text>
          <View style={s.slugBox}>
            <Text style={s.slugHost} numberOfLines={1}>{host.replace(/^https?:\/\//, "")}</Text>
            <TextInput
              value={slug} onChangeText={(v) => setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}
              autoCapitalize="none" autoCorrect={false} maxLength={40} style={s.slugIn} placeholderTextColor={C.muted} accessibilityLabel={tr("Adresse", "Address")}
            />
          </View>
          <Text style={s.hint}>{tr("3 à 40 caractères : lettres minuscules, chiffres et tirets.", "3 to 40 characters: lowercase letters, numbers and hyphens.")}</Text>
        </View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  meta: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 2 },
  full: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, borderRadius: R.btn, backgroundColor: C.card2 },
  fullT: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  curRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cur: { flexDirection: "row", backgroundColor: C.card2, borderRadius: R.pill, padding: 3 },
  curItem: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: R.pill },
  curOn: { backgroundColor: C.primary },
  curT: { color: C.text, fontFamily: F.bold, fontSize: 12 },
  plan: { flexDirection: "row", gap: 12, backgroundColor: C.card, borderRadius: R.card, padding: 14, borderWidth: 1.5, borderColor: C.border },
  planOn: { borderColor: C.primary, backgroundColor: C.card2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.field, alignItems: "center", justifyContent: "center", marginTop: 2 },
  radioOn: { borderColor: C.primary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary },
  planTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  planName: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  planPrice: { color: C.primary, fontFamily: F.extrabold, fontSize: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slugBox: { flexDirection: "row", alignItems: "center", minHeight: 48, borderRadius: R.field, borderWidth: 1, borderColor: C.field, backgroundColor: C.card, paddingHorizontal: 12, gap: 2 },
  slugHost: { color: C.muted, fontFamily: F.regular, fontSize: 13, flexShrink: 1 },
  slugIn: { flex: 1, color: C.text, fontFamily: F.medium, fontSize: 15, minHeight: 44 },
}));
