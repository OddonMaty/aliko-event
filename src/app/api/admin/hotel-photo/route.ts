import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { MAX_HOTEL_PHOTOS } from "@/lib/hotels";
import { handle, json } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

const MAX_BYTES = 4 * 1024 * 1024;

function detectType(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  return null;
}

async function adminOnly() {
  const user = await requireApiUser();
  if (user.role !== "admin") throw new HttpError(403, "Réservé à l'administrateur");
  return user;
}

/** Ajoute une photo à un hôtel (8 maximum). */
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new HttpError(503, "Stockage des photos non configuré");
  const admin = await adminOnly();
  await rateLimit(`hotel-photo:${admin.id}`, 80, 3600);
  const form = await req.formData();
  const hotelId = String(form.get("hotelId") ?? "");
  const file = form.get("file");
  if (!isUuid(hotelId)) throw new HttpError(400, "Hôtel inconnu");
  if (!(file instanceof File)) throw new HttpError(400, "Fichier manquant");
  if (file.size === 0 || file.size > MAX_BYTES) throw new HttpError(400, "Image trop lourde (4 Mo maximum)");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectType(bytes);
  if (!type) throw new HttpError(400, "Format non supporté (JPEG, PNG ou WebP)");
  const h = (await q<{ n: number }>`SELECT jsonb_array_length(photos)::int AS n FROM hotels WHERE id = ${hotelId}`)[0];
  if (!h) throw new HttpError(404, "Hôtel introuvable");
  if (h.n >= MAX_HOTEL_PHOTOS) throw new HttpError(400, `${MAX_HOTEL_PHOTOS} photos maximum par hôtel`);
  const blob = await put(`hotels/${hotelId}/${randomUUID()}.${type.ext}`, Buffer.from(bytes), { access: "public", contentType: type.mime, addRandomSuffix: false });
  await q`UPDATE hotels SET photos = photos || ${JSON.stringify([blob.url])}::jsonb WHERE id = ${hotelId}`;
  await audit(admin.id, "admin.hotel.photo.add", "hotel", hotelId);
  return json({ ok: true, url: blob.url });
});

/** Retire une photo d'un hôtel. */
export const DELETE = handle(async (req) => {
  assertSameOrigin(req);
  const admin = await adminOnly();
  const sp = new URL(req.url).searchParams;
  const hotelId = sp.get("hotelId") ?? "";
  const url = sp.get("url") ?? "";
  if (!isUuid(hotelId) || !url) throw new HttpError(400, "Paramètres manquants");
  const rows = await q<{ id: string }>`
    UPDATE hotels SET photos = COALESCE((SELECT jsonb_agg(p) FROM jsonb_array_elements(photos) p WHERE p #>> '{}' <> ${url}), '[]'::jsonb)
    WHERE id = ${hotelId} AND photos @> ${JSON.stringify([url])}::jsonb RETURNING id::text AS id`;
  if (!rows[0]) throw new HttpError(404, "Photo introuvable");
  await del(url).catch(() => undefined);
  await audit(admin.id, "admin.hotel.photo.remove", "hotel", hotelId);
  return json({ ok: true });
});
