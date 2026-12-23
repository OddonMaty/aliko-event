import { requireApiUser } from "@/lib/auth";
import { cancelHotelBooking } from "@/lib/hotel-booking";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

// Le client annule sa demande (en attente ou confirmée) ; l'administrateur est prévenu.
export const POST = handle(async (req, ctx) => {
  const t = await getT();
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`hotel-cancel:${user.id}`, 20, 3600);
  const { id } = (await ctx.params) as { id: string };
  if (!isUuid(id)) throw new HttpError(404, t("Réservation introuvable", "Booking not found"));
  await cancelHotelBooking(user.id, id);
  return json({ ok: true });
});
