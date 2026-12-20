// Aperçu de l'invitation : le vrai rendu du serveur (même page que celle des invités, avec le design du modèle choisi),
// affiché dans un cadre de téléphone. Rien n'est redessiné dans l'app, donc aucun écart avec le résultat final.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { API_URL, webUrl } from "../api";
import { F } from "../fonts";
import { C, R, themed, useTheme } from "../theme";
import { isSamplePhoto, TFn } from "./types";

export const photoUri = (u: string, category: string) =>
  isSamplePhoto(u) ? `${API_URL}/api/sample/${category}?w=700` : u;

// Fixe la largeur : aucun défilement latéral dans le cadre.
const VIEWPORT = `(function(){var m=document.querySelector('meta[name=viewport]');if(!m){m=document.createElement('meta');m.name='viewport';document.head.appendChild(m)}m.content='width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no';})();true;`;

export function LivePreview({ id, refresh, tr }: { id: string; refresh: () => Promise<unknown>; tr: TFn }) {
  useTheme();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [n, setN] = useState(0);

  useEffect(() => {
    let alive = true;
    setUrl(null);
    setFailed(false);
    (async () => {
      try {
        await refresh(); // enregistre d'abord les dernières modifications
        const u = await webUrl(`/m/apercu/${id}`);
        if (alive) setUrl(u);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, n]);

  return (
    <View style={{ gap: 10 }}>
      <View style={s.frame}>
        {url ? (
          <WebView
            source={{ uri: url }}
            sharedCookiesEnabled
            setSupportMultipleWindows={false}
            nestedScrollEnabled
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            injectedJavaScriptBeforeContentLoaded={VIEWPORT}
            style={{ backgroundColor: "transparent" }}
            onError={() => setFailed(true)}
          />
        ) : failed ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={26} color={C.muted} />
            <Text style={s.msg}>{tr("Aperçu indisponible. Vérifiez la connexion.", "Preview unavailable. Check your connection.")}</Text>
          </View>
        ) : (
          <View style={s.center}><ActivityIndicator color={C.primary} /></View>
        )}
      </View>
      <Pressable onPress={() => setN((v) => v + 1)} style={s.reload} accessibilityRole="button">
        <Ionicons name="refresh" size={16} color={C.primary} />
        <Text style={s.reloadT}>{tr("Actualiser l'aperçu", "Refresh preview")}</Text>
      </Pressable>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  frame: { height: 560, borderRadius: R.card, overflow: "hidden", borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 },
  msg: { color: C.muted, fontFamily: F.regular, fontSize: 13, textAlign: "center" },
  reload: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 6 },
  reloadT: { color: C.primary, fontFamily: F.medium, fontSize: 13 },
}));
