import QRCode from "qrcode";

import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/security";
import { isTransportCode } from "@/lib/transport";

// QR d'embarquement : il encode uniquement le code du billet. Réservé au propriétaire (session ou jeton de l'app).
export const GET = handle(async (_req, ctx) => {
  const { code } = (await ctx.params) as { code: string };
  const user = await getCurrentUser();
  if (!user || !isTransportCode(code)) throw new HttpError(404, "Billet introuvable");
  const r = await q`SELECT 1 FROM transport_tickets WHERE code = ${code} AND buyer_id = ${user.id} AND status <> 'void'`;
  if (!r[0]) throw new HttpError(404, "Billet introuvable");
  const png = await QRCode.toBuffer(code, { errorCorrectionLevel: "H", margin: 2, type: "png", width: 600, color: { dark: "#111111", light: "#ffffff" } });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex" } });
});
