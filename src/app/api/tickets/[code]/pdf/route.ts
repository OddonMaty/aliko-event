import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { fmtEventDate } from "@/lib/event-format";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/security";
import { buildTicketPdf } from "@/lib/ticket-pdf";
import { isTicketCode } from "@/lib/ticketing";

// Billet en PDF (QR code inclus), réservé à son propriétaire.
export const GET = handle(async (_req, ctx) => {
  const { code } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || !isTicketCode(code)) throw new HttpError(404, "Billet introuvable");
  const rows = await q<{ holder: string | null; status: string; type: string; title: string; venue: string; city: string; startsAt: string }>`
    SELECT k.holder_name AS holder, k.status, tt.name AS type, e.title, e.venue, e.city, e.starts_at::text AS "startsAt"
    FROM tickets k JOIN events e ON e.id = k.event_id JOIN ticket_types tt ON tt.id = k.ticket_type_id
    WHERE k.code = ${code} AND k.buyer_id = ${user.id} AND k.status <> 'void'`;
  const k = rows[0];
  if (!k) throw new HttpError(404, "Billet introuvable");
  const pdf = buildTicketPdf({
    title: k.title, when: fmtEventDate(k.startsAt), where: [k.venue, k.city].filter(Boolean).join(", "),
    type: k.type, holder: k.holder, code, used: k.status === "used",
  });
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="billet-${code}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
});
