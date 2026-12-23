import { z } from "zod";

import { q } from "@/lib/db";
import { assertManagesHotel } from "@/lib/hotel-manage";
import { handle, json, readJson } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { hasRole, requireApiRole } from "@/lib/roles";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

const schema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(""),
  priceUsd: z.number().min(0).max(100000),
  capacity: z.number().int().min(1).max(20),
});

// Ajoute ou modifie une chambre (prix par nuit en dollars).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Hôtel introuvable");
  const user = await requireApiRole("hotelier");
  await rateLimit(`hotel-room:${user.id}`, 60, 3600);
  await assertManagesHotel(id, user.id, hasRole(user, "admin"));
  const b = schema.parse(await readJson(req));
  const cents = Math.round(b.priceUsd * 100);
  if (b.roomId) {
    const r = await q`UPDATE hotel_rooms SET name = ${b.name}, description = ${b.description}, price_usd_cents = ${cents}, capacity = ${b.capacity} WHERE id = ${b.roomId} AND hotel_id = ${id} RETURNING id`;
    if (!r[0]) throw new HttpError(404, "Chambre introuvable");
  } else {
    const n = (await q<{ n: number }>`SELECT count(*)::int AS n FROM hotel_rooms WHERE hotel_id = ${id}`)[0].n;
    if (n >= 30) throw new HttpError(400, "30 chambres au maximum par hôtel");
    await q`INSERT INTO hotel_rooms (hotel_id, name, description, price_usd_cents, capacity) VALUES (${id}, ${b.name}, ${b.description}, ${cents}, ${b.capacity})`;
  }
  await audit(user.id, "hotel.room.save", "hotel", id);
  return json({ ok: true });
});

// Supprime une chambre (les demandes déjà reçues restent, sans chambre rattachée).
export const DELETE = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, "Hôtel introuvable");
  const user = await requireApiRole("hotelier");
  await rateLimit(`hotel-room:${user.id}`, 60, 3600);
  await assertManagesHotel(id, user.id, hasRole(user, "admin"));
  const { roomId } = z.object({ roomId: z.string().uuid() }).parse(await readJson(req));
  await q`DELETE FROM hotel_rooms WHERE id = ${roomId} AND hotel_id = ${id}`;
  await audit(user.id, "hotel.room.delete", "hotel", id);
  return json({ ok: true });
});
