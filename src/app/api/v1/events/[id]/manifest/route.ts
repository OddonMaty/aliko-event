import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { audit, rateLimit } from "@/lib/security";
import { assertOwner } from "@/lib/ticketing";

// Liste des billets valides ou déjà utilisés d'un événement, à télécharger sur le téléphone de l'agent d'entrée
// pour contrôler sans connexion. Réservée à l'organisateur (ou l'administrateur).
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  await rateLimit(`tk-manifest:${user.id}`, 60, 3600);
  const { id } = (await ctx.params) as { id: string };
  const ev = await assertOwner(id, user.id, user.role);
  const rows = await q<{ code: string; holder: string | null; type: string; used: boolean }>`
    SELECT k.code, k.holder_name AS holder, tt.name AS type, (k.status = 'used') AS used
    FROM tickets k JOIN ticket_types tt ON tt.id = k.ticket_type_id
    WHERE k.event_id = ${ev.id} AND k.status IN ('valid','used') ORDER BY k.created_at LIMIT 20000`;
  await audit(user.id, "tickets.manifest", "event", ev.id, { count: rows.length });
  return json({ event: { id: ev.id, title: ev.title, startsAt: ev.starts_at }, generatedAt: new Date().toISOString(), tickets: rows }, 200, { "Cache-Control": "no-store" });
});
