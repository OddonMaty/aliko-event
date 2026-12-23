import QRCode from "qrcode";

import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle } from "@/lib/http";
import { isUuid } from "@/lib/invitations";
import { HttpError } from "@/lib/security";

// Bon de réservation : le QR encode uniquement la référence. Réservé au client, une fois la demande confirmée.
export const GET = handle(async (_req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  const user = await getCurrentUser();
  if (!user || !isUuid(id)) throw new HttpError(404, "Réservation introuvable");
  const r = (await q<{ reference: string }>`SELECT reference FROM hotel_bookings WHERE id = ${id} AND user_id = ${user.id} AND status = 'confirmed'`)[0];
  if (!r) throw new HttpError(404, "Réservation introuvable");
  const png = await QRCode.toBuffer(r.reference, { errorCorrectionLevel: "H", margin: 2, type: "png", width: 600, color: { dark: "#111111", light: "#ffffff" } });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex" } });
});
