import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { uploadFile } from "../api";
import { F } from "../fonts";
import { C, R, themed, useTheme } from "../theme";
import { photoUri } from "./Preview";
import { Content, isSamplePhoto, TFn, TierEdit } from "./types";

const MAX_AUDIO = 8 * 1024 * 1024;

export function PhotosTab({ id, category, content, set, tier, tr, goPlan }: { id: string; category: string; content: Content; set: (p: Partial<Content>) => void; tier: TierEdit; tr: TFn; goPlan: () => void }) {
  useTheme();
  const [busy, setBusy] = useState("");
  const real = content.photos.filter((p) => !isSamplePhoto(p));
  const shown = real.length ? real : content.photos; // l'illustration d'exemple s'efface dès la première vraie photo
  const left = tier.maxPhotos - real.length;

  async function addPhotos() {
    if (left <= 0) return Alert.alert(tr("Limite atteinte", "Limit reached"), tr(`Cette formule autorise ${tier.maxPhotos} photo(s).`, `This plan allows ${tier.maxPhotos} photo(s).`));
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert(tr("Accès aux photos refusé", "Photo access denied"), tr("Autorisez l'accès aux photos dans les réglages du téléphone.", "Allow photo access in your phone settings."));
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: left > 1, selectionLimit: left, quality: 0.9 });
    if (res.canceled || !res.assets.length) return;
    const urls: string[] = [];
    const errors: string[] = [];
    for (let i = 0; i < res.assets.length; i++) {
      setBusy(tr(`Envoi ${i + 1}/${res.assets.length}…`, `Uploading ${i + 1}/${res.assets.length}…`));
      let uri = res.assets[i].uri;
      try {
        const m = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1600 } }], { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG });
        uri = m.uri;
      } catch { /* on envoie l'original */ }
      try {
        urls.push(await uploadFile({ uri, name: "photo.jpg", type: "image/jpeg" }, { invitationId: id }));
      } catch (e) {
        errors.push(e instanceof Error ? e.message : "Erreur");
      }
    }
    setBusy("");
    if (urls.length) set({ photos: [...real, ...urls].slice(0, tier.maxPhotos) });
    if (errors.length) Alert.alert(tr("Envoi impossible", "Upload failed"), errors[0]);
  }

  async function addMusic() {
    const res = await DocumentPicker.getDocumentAsync({ type: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/ogg", "audio/*"], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const f = res.assets[0];
    if (f.size && f.size > MAX_AUDIO) return Alert.alert(tr("Fichier trop lourd", "File too large"), tr("8 Mo maximum.", "8 MB maximum."));
    setBusy(tr("Envoi de la musique…", "Uploading music…"));
    try {
      const url = await uploadFile({ uri: f.uri, name: f.name || "musique.mp3", type: f.mimeType || "audio/mpeg" }, { invitationId: id, kind: "music" });
      set({ music: url });
    } catch (e) {
      Alert.alert(tr("Envoi impossible", "Upload failed"), e instanceof Error ? e.message : "Erreur");
    } finally { setBusy(""); }
  }

  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 4 }}>
        <Text style={s.h}>{tr("Photos", "Photos")}</Text>
        <Text style={s.hint}>
          {tr(`${real.length} sur ${tier.maxPhotos} · formule ${tier.label}`, `${real.length} of ${tier.maxPhotos} · ${tier.label} plan`)} · {tr("JPG ou PNG", "JPG or PNG")}
        </Text>
      </View>
      <View style={s.grid}>
        {shown.map((p) => (
          <View key={p} style={s.cell}>
            <Image source={{ uri: photoUri(p, category) }} style={s.img} resizeMode="cover" />
            {!isSamplePhoto(p) && (
              <Pressable onPress={() => set({ photos: real.filter((x) => x !== p) })} style={s.x} hitSlop={6} accessibilityLabel={tr("Retirer la photo", "Remove photo")}>
                <Ionicons name="close" size={16} color="#FFFFFF" />
              </Pressable>
            )}
          </View>
        ))}
        {left > 0 && (
          <Pressable onPress={addPhotos} style={[s.cell, s.addCell]} accessibilityRole="button" accessibilityLabel={tr("Ajouter des photos", "Add photos")}>
            <Ionicons name="add" size={28} color={C.primary} />
            <Text style={s.addT}>{tr("Ajouter", "Add")}</Text>
          </Pressable>
        )}
      </View>
      {!real.length && <Text style={s.hint}>{tr("En attendant vos photos, une illustration d'exemple est affichée.", "Until you add photos, a sample illustration is shown.")}</Text>}

      <View style={{ gap: 8 }}>
        <Text style={s.h}>{tr("Musique d'ambiance", "Background music")}</Text>
        {tier.music ? (
          <>
            {content.music ? (
              <View style={s.track}>
                <Ionicons name="musical-notes" size={20} color={C.primary} />
                <Text style={s.trackT} numberOfLines={1}>{decodeURIComponent(content.music.split("/").pop() ?? "")}</Text>
                <Pressable onPress={() => set({ music: "" })} hitSlop={8} accessibilityLabel={tr("Retirer la musique", "Remove music")}><Ionicons name="trash-outline" size={20} color={C.bad} /></Pressable>
              </View>
            ) : null}
            <Pressable onPress={addMusic} style={s.addRow} accessibilityRole="button">
              <Ionicons name="cloud-upload-outline" size={20} color={C.primary} />
              <Text style={s.addRowT}>{tr("Importer mon morceau (MP3)", "Import my track (MP3)")}</Text>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={goPlan} style={s.lock} accessibilityRole="button">
            <Ionicons name="lock-closed" size={18} color={C.accentText} />
            <Text style={s.lockT}>{tr("Réservée à la formule Premium", "Reserved for the Premium plan")}</Text>
            <Text style={s.lockLink}>{tr("Voir les formules", "See plans")}</Text>
          </Pressable>
        )}
      </View>

      {!!busy && (
        <View style={s.busy}><ActivityIndicator color={C.primary} /><Text style={s.hint}>{busy}</Text></View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  h: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  hint: { color: C.muted, fontFamily: F.regular, fontSize: 13 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "31.5%", aspectRatio: 1, borderRadius: R.field, overflow: "hidden", backgroundColor: C.card2 },
  img: { width: "100%", height: "100%" },
  x: { position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  addCell: { borderWidth: 1.5, borderStyle: "dashed", borderColor: C.primary, alignItems: "center", justifyContent: "center", backgroundColor: C.card },
  addT: { color: C.primary, fontFamily: F.bold, fontSize: 12 },
  track: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.card, borderRadius: R.field, borderWidth: 1, borderColor: C.border, padding: 12 },
  trackT: { flex: 1, color: C.text, fontFamily: F.medium, fontSize: 14 },
  addRow: { minHeight: 52, borderRadius: R.btn, borderWidth: 1.5, borderStyle: "dashed", borderColor: C.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  addRowT: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  lock: { backgroundColor: "#FFF6DD", borderRadius: R.card, padding: 14, gap: 6, alignItems: "flex-start" },
  lockT: { color: "#4D3A00", fontFamily: F.medium, fontSize: 14 },
  lockLink: { color: C.primary, fontFamily: F.bold, fontSize: 14 },
  busy: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.card, borderRadius: R.field, padding: 12, borderWidth: 1, borderColor: C.border },
}));
