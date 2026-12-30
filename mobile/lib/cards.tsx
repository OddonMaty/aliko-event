import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { API_URL, CatalogEvent, CatalogTemplate, usd } from "./api";
import { C, R, themed, useTheme } from "./theme";
import { F, H } from "./fonts";
import { HeartButton } from "./favorites";
import { useI18n } from "./i18n";
import { fmtDate } from "./ui";

export const CARD_W = 140;
const CARD_H = Math.round((CARD_W * 4) / 3);

/** Image 3:4 chargée depuis le serveur ; une couleur unie la remplace si le chargement échoue. */
function Remote({ uri, fallback, width }: { uri: string; fallback: string; width: number }) {
  const [failed, setFailed] = useState(false);
  const h = Math.round((width * 4) / 3);
  return (
    <View style={[s.img, { width, height: h, backgroundColor: fallback }]}>
      {!failed && <Image source={{ uri }} style={{ width, height: h }} onError={() => setFailed(true)} />}
    </View>
  );
}

/** Carte d'une invitation d'exemple (le design avec le contenu du type d'événement). */
export function TemplateCard({ template, category, price, onPress, width = CARD_W }: { template: CatalogTemplate; category: string; price: number; onPress: () => void; width?: number }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width }, pressed && { opacity: 0.8 }]}>
      <Remote uri={`${API_URL}/api/m/preview/${template.id}?c=${category}`} fallback={template.palette.bg} width={width} />
      <Text style={s.name} numberOfLines={1}>{template.name}</Text>
      <Text style={s.price}>{t("dès", "from")} {usd(price)}</Text>
    </Pressable>
  );
}

/** Carte d'une affiche d'événement d'exemple. */
export function PosterCard({ event, onPress, width = CARD_W }: { event: CatalogEvent; onPress: () => void; width?: number }) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width }, pressed && { opacity: 0.8 }]}>
      <Remote uri={event.cover ?? `${API_URL}/api/m/poster/${event.id}`} fallback={C.card2} width={width} />
      <HeartButton item={{ kind: "event", id: event.id, data: event }} size={30} style={{ position: "absolute", top: 8, right: 8 }} />
      <Text style={s.name} numberOfLines={1}>{event.title}</Text>
      <Text style={s.sub} numberOfLines={1}>{fmtDate(event.date)} · {event.place}</Text>
      <Text style={s.price}>{t("dès", "from")} {usd(event.priceCents)}</Text>
    </Pressable>
  );
}

/** Section : titre, lien « Voir tout » et rangée de cartes défilante (ou grille de 2 colonnes). */
export function Section({ title, caption, onMore, children, grid }: { title: string; caption?: string; onMore?: () => void; children: React.ReactNode; grid?: boolean }) {
  const { t } = useI18n();
  return (
    <View style={{ gap: 10 }}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>{title}</Text>
          {!!caption && <Text style={s.caption} numberOfLines={1}>{caption}</Text>}
        </View>
        {onMore && <Pressable onPress={onMore} hitSlop={8}><Text style={s.more}>{t("Voir tout", "See all")}</Text></Pressable>}
      </View>
      {grid ? (
        <View style={s.grid}>{children}</View>
      ) : (
        <ScrollRow>{children}</ScrollRow>
      )}
    </View>
  );
}

function ScrollRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
      {children}
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  img: { borderRadius: R.card, overflow: "hidden", borderWidth: 1, borderColor: C.border },
  name: { color: C.text, fontFamily: F.semibold, fontSize: 13, marginTop: 6 },
  sub: { color: C.muted, fontFamily: F.regular, fontSize: 11, marginTop: 1 },
  price: { color: C.gold, fontFamily: F.semibold, fontSize: 12, marginTop: 2 },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 8 },
  title: { color: C.text, fontFamily: H.bold, fontSize: 16 },
  caption: { color: C.muted, fontFamily: F.regular, fontSize: 12, marginTop: 1 },
  more: { color: C.gold, fontFamily: F.semibold, fontSize: 13 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14, paddingHorizontal: 16 },
}));
