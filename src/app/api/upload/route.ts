import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

import { requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { TIER_INFO } from "@/lib/catalog";
import { getOwnedInvitation } from "@/lib/invitations";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

const MAX_BYTES = 4 * 1024 * 1024; // le navigateur compresse avant l'envoi (≈ 1 Mo)
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

function detectAudio(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return { mime: "audio/mpeg", ext: "mp3" }; // ID3
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return { mime: "audio/mpeg", ext: "mp3" }; // trame MP3
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return { mime: "audio/mp4", ext: "m4a" }; // ftyp
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return { mime: "audio/ogg", ext: "ogg" }; // OggS
  return null;
}

function detectType(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const t = await getT();
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new HttpError(503, t("Stockage des photos non configuré (BLOB_READ_WRITE_TOKEN manquant)", "Photo storage is not configured (BLOB_READ_WRITE_TOKEN missing)"));
  }
  const user = await requireApiUser();
  await rateLimit(`upload:${user.id}`, 40, 3600);

  const form = await req.formData();
  const file = form.get("file");
  const invitationId = String(form.get("invitationId") ?? "");
  if (!(file instanceof File)) throw new HttpError(400, t("Fichier manquant", "Missing file"));
  if (form.get("kind") === "poster") {
    // Affiche d'un événement : image seule, pas liée à une invitation.
    if (file.size === 0 || file.size > MAX_BYTES) throw new HttpError(400, t("Image trop lourde (4 Mo maximum)", "Image too large (4 MB maximum)"));
    const pb = new Uint8Array(await file.arrayBuffer());
    const pt = detectType(pb);
    if (!pt) throw new HttpError(400, t("Format non supporté (JPEG, PNG ou WebP)", "Unsupported format (JPEG, PNG or WebP)"));
    const pblob = await put(`events/${user.id}/${randomUUID()}.${pt.ext}`, Buffer.from(pb), { access: "public", contentType: pt.mime, addRandomSuffix: false });
    return json({ url: pblob.url });
  }
  const isMusic = form.get("kind") === "music";
  if (isMusic) {
    if (file.size === 0 || file.size > MAX_AUDIO_BYTES) throw new HttpError(400, t("Fichier audio trop lourd (8 Mo maximum)", "Audio file too large (8 MB maximum)"));
  } else if (file.size === 0 || file.size > MAX_BYTES) {
    throw new HttpError(400, t("Image trop lourde (4 Mo maximum)", "Image too large (4 MB maximum)"));
  }

  const inv = await getOwnedInvitation(invitationId, user.id);
  if (inv.status !== "draft" && inv.status !== "published" && inv.status !== "unpaid") throw new HttpError(403, t("Téléversement impossible", "Upload failed"));

  if (isMusic && !TIER_INFO[inv.tier].music) throw new HttpError(403, t("La musique d'ambiance est réservée à la formule Premium", "Background music is reserved for the Premium plan"));

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isMusic) {
    const audio = detectAudio(bytes);
    if (!audio) throw new HttpError(400, t("Format non supporté (MP3, M4A ou OGG)", "Unsupported format (MP3, M4A or OGG)"));
    const blob = await put(`inv/${inv.id}/${randomUUID()}.${audio.ext}`, Buffer.from(bytes), { access: "public", contentType: audio.mime, addRandomSuffix: false });
    return json({ url: blob.url });
  }
  const type = detectType(bytes); // on ne se fie pas au type annoncé par le navigateur
  if (!type) throw new HttpError(400, t("Format non supporté (JPEG, PNG ou WebP)", "Unsupported format (JPEG, PNG or WebP)"));

  const blob = await put(`inv/${inv.id}/${randomUUID()}.${type.ext}`, Buffer.from(bytes), {
    access: "public",
    contentType: type.mime,
    addRandomSuffix: false,
  });
  return json({ url: blob.url });
});
