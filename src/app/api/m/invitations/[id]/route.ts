import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { getOwnedInvitation, parseStoredContent } from "@/lib/invitations";

// Détail d'une invitation : invités (avec lien personnel) et réponses reçues.
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  const c = parseStoredContent(inv.content);
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";

  const guests = await q<{ id: string; name: string; token: string; party_type: string; attendance: string | null; checked_in: boolean }>`
    SELECT g.id, g.name, g.token, g.party_type, r.attendance, (g.checked_in_at IS NOT NULL) AS checked_in
    FROM guests g LEFT JOIN rsvps r ON r.guest_id = g.id
    WHERE g.invitation_id = ${inv.id} ORDER BY g.created_at ASC LIMIT 1000`;
  const rsvps = await q<{ id: string; name: string; phone: string | null; attendance: string; party_size: number; drink: string | null; message: string | null; created_at: Date }>`
    SELECT id, name, phone, attendance, party_size, drink, message, created_at
    FROM rsvps WHERE invitation_id = ${inv.id} ORDER BY created_at DESC LIMIT 1000`;

  return json({
    invitation: {
      id: inv.id, slug: inv.slug, url: `${base}/i/${inv.slug}`, status: inv.status, tier: inv.tier, category: inv.category,
      guestLimit: inv.guest_limit, title: c.title, subtitle: c.subtitle, date: inv.event_date,
    },
    guests: guests.map((g) => ({
      id: g.id, name: g.name, partyType: g.party_type, attendance: g.attendance, checkedIn: g.checked_in,
      link: `${base}/i/${inv.slug}?g=${g.token}`,
    })),
    rsvps: rsvps.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() })),
  });
});
