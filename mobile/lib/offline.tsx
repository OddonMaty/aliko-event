// Code QR d'un billet : copié sur le téléphone à la première vue, puis lu depuis le téléphone (marche sans réseau).
import * as FS from "expo-file-system/legacy";
import { useEffect, useState } from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

import { API_URL } from "./api";
import { offlineDir, safeName } from "./offline-store";

export function CachedQr({ path, id, token, style }: { path: string; id: string; token: string | null; style: StyleProp<ImageStyle> }) {
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    (async () => {
      const file = `${offlineDir()}qr-${safeName(id)}.png`;
      try {
        const info = await FS.getInfoAsync(file);
        if (info.exists) { if (!off) setLocal(file); return; }
        if (!token) return;
        await FS.makeDirectoryAsync(offlineDir(), { intermediates: true }).catch(() => {});
        const res = await FS.downloadAsync(`${API_URL}${path}`, file, { headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 200) { if (!off) setLocal(file); }
        else await FS.deleteAsync(file, { idempotent: true });
      } catch { /* hors connexion et pas encore copié : on retombe sur l'image distante ci-dessous */ }
    })();
    return () => { off = true; };
  }, [path, id, token]);
  const source = local ? { uri: local } : { uri: `${API_URL}${path}`, headers: { Authorization: `Bearer ${token}` } };
  return <Image source={source} style={style} />;
}
