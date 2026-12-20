// Aperçu simplifié de l'invitation (vignette). L'aperçu fidèle s'ouvre en plein écran (page du serveur).
import { Image, StyleSheet, Text, View } from "react-native";

import { API_URL } from "../api";
import { F, H } from "../fonts";
import { C, R, themed, useTheme } from "../theme";
import { fmtDate } from "../ui";
import { Content, isSamplePhoto } from "./types";

export const photoUri = (u: string, category: string) =>
  isSamplePhoto(u) ? `${API_URL}/api/sample/${category}?w=700` : u;

export function MiniPreview({ content, category, place }: { content: Content; category: string; place?: string }) {
  useTheme();
  const cover = content.photos[0] ? photoUri(content.photos[0], category) : `${API_URL}/api/sample/${category}?w=700`;
  return (
    <View style={s.card}>
      <Image source={{ uri: cover }} style={s.img} resizeMode="cover" />
      <View style={s.shade} />
      <View style={s.text}>
        {!!content.eyebrow && <Text style={s.eyebrow} numberOfLines={1}>{content.eyebrow}</Text>}
        <Text style={s.title} numberOfLines={2}>{content.title || "…"}</Text>
        {!!content.subtitle && <Text style={s.sub} numberOfLines={1}>{content.subtitle}</Text>}
        <Text style={s.sub} numberOfLines={1}>{[content.date ? fmtDate(content.date) : "", content.time].filter(Boolean).join(" · ")}</Text>
        {!!(content.venueName || place) && <Text style={s.sub} numberOfLines={1}>{content.venueName || place}</Text>}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  card: { borderRadius: R.card, overflow: "hidden", backgroundColor: "#0E2A20", aspectRatio: 4 / 5, width: "100%" },
  img: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.42)" },
  text: { position: "absolute", left: 16, right: 16, bottom: 18, gap: 4, alignItems: "center" },
  eyebrow: { color: "#B6E8D2", fontFamily: F.medium, fontSize: 12, textAlign: "center" },
  title: { color: "#FFFFFF", fontFamily: H.extrabold, fontSize: 26, lineHeight: 32, textAlign: "center" },
  sub: { color: "#FFFFFF", fontFamily: F.regular, fontSize: 13, textAlign: "center", opacity: 0.92 },
}));
