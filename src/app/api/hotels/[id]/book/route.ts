import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { requestHotelBooking } from "@/lib/hotel-booking";
import { DATE_RE } from "@/lib/hotels";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

const schema = z.object({
  roomId: z.string().uuid().nullable().optional(),
  checkIn: z.string().regex(DATE_RE),
  checkOut: z.string().regex(DATE_RE),
  guests: z.number().int().min(1).max(20),
  guestName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[+0-9 ().-]{6,20}$/),
  note: z.string().trim().max(500).default(""),
});

// Demande de réservation (aucun paiement en ligne) : l'administrateur confirme ensuite avec l'hôtel.
export const POST = handle(async (req, ctx) => {
  const t = await getT();
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`hotel-book:${user.id}`, 10, 3600);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, t("Hôtel introuvable", "Hotel not found"));
  const b = schema.parse(await readJson(req));
  return json(await requestHotelBooking(user.id, id, b));
});
