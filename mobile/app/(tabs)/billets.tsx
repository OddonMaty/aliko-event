import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { C } from "../../lib/theme";
import { Card, Pill, ScreenHeader } from "../../lib/ui";

type IconName = ComponentProps<typeof Ionicons>["name"];
const KINDS: { icon: IconName; title: string; text: string }[] = [
  { icon: "musical-notes-outline", title: "Concerts", text: "Réservez vos places pour les concerts près de chez vous." },
  { icon: "sparkles-outline", title: "Soirées et festivals", text: "Billets en quelques secondes, avec QR code à l'entrée." },
  { icon: "mic-outline", title: "Conférences", text: "Inscriptions et pass numériques pour les participants." },
];

export default function Billets() {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenHeader title="Billets" subtitle="Réserver et vendre des billets" right={<Pill label="Bientôt" tone="gold" />} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 10 }}>
        <Text style={s.intro}>La billetterie arrive sur Aliko Event : réservez vos places ou vendez celles de votre événement, avec un pass QR contrôlé à l'entrée.</Text>
        {KINDS.map((k) => (
          <Card key={k.title} style={s.row}>
            <Ionicons name={k.icon} size={26} color={C.gold} />
            <View style={{ flex: 1 }}>
              <Text style={s.t}>{k.title}</Text>
              <Text style={s.m}>{k.text}</Text>
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  intro: { color: C.muted, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  t: { color: C.text, fontSize: 15, fontWeight: "600" },
  m: { color: C.muted, fontSize: 12, marginTop: 2 },
});
