import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { parseStoredContent } from "@/lib/invitations";

// Liste des invitations de l'organisateur (pour l'app mobile).
export const GET = handle(async () => {
  const user = await requireApiUser();
  const rows = await q<{
    id: string; slug: string; template_id: string; category: string; tier: string; status: string; content: unknown;
    event_date: string | null; guest_limit: number; rsvp_count: number; guest_count: number;
  }>`
    SELECT i.id, i.slug, i.template_id, i.category, i.tier, i.status, i.content, i.event_date::text AS event_date, i.guest_limit,
           (SELECT count(*)::int FROM rsvps r WHERE r.invitation_id = i.id) AS rsvp_count,
           (SELECT count(*)::int FROM guests g WHERE g.invitation_id = i.id) AS guest_count
    FROM invitations i WHERE i.user_id = ${user.id} ORDER BY i.created_at DESC`;
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return json({
    invitations: rows.map((r) => {
      const c = parseStoredContent(r.content);
      return {
        id: r.id, slug: r.slug, url: `${base}/i/${r.slug}`, category: r.category, tier: r.tier, status: r.status,
        title: c.title ?? "", date: r.event_date, guestLimit: r.guest_limit, guestCount: r.guest_count, rsvpCount: r.rsvp_count,
        photo: c.photos?.[0]?.startsWith("http") ? c.photos[0] : null,
      };
    }),
  });
});
