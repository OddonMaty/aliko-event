import { requireApiUser } from "@/lib/auth";
import { commissionLabel } from "@/lib/commission";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { getSettings } from "@/lib/settings";
import { assertOwner, ticketTypes } from "@/lib/ticketing";
import { appUrl } from "@/lib/utils";

// Tout pour gérer un événement dans l'app : infos modifiables, billets (vendus/restants), chiffres, annulation, acheteurs.
export const GET = handle(async (_req, ctx) => {
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const ev = await assertOwner(id, user.id, user.role);
  const [types, settings, tot, cx, buyers] = await Promise.all([
    ticketTypes(ev.id),
    getSettings(),
    q<{ gross: number; commission: number; sold: number; used: number }>`
      SELECT COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE event_id = ${ev.id} AND status = 'paid'), 0)::int AS gross,
             COALESCE((SELECT sum(commission_usd_cents) FROM ticket_orders WHERE event_id = ${ev.id} AND status = 'paid'), 0)::int AS commission,
             (SELECT count(*)::int FROM tickets WHERE event_id = ${ev.id} AND status <> 'void') AS sold,
             (SELECT count(*)::int FROM tickets WHERE event_id = ${ev.id} AND status = 'used') AS used`,
    q<{ cancelled_at: string | null; cancel_reason: string | null; refunded: number; refunded_cents: number }>`
      SELECT e.cancelled_at::text AS cancelled_at, e.cancel_reason,
        (SELECT count(*)::int FROM ticket_orders WHERE event_id = e.id AND status = 'refunded') AS refunded,
        COALESCE((SELECT sum(total_usd_cents) FROM ticket_orders WHERE event_id = e.id AND status = 'refunded'), 0)::int AS refunded_cents
      FROM events e WHERE e.id = ${ev.id}`,
    q<{ code: string; holder: string | null; type: string; status: string; buyer: string }>`
      SELECT k.code, k.holder_name AS holder, tt.name AS type, k.status, u.name AS buyer
      FROM tickets k JOIN ticket_types tt ON tt.id = k.ticket_type_id JOIN users u ON u.id = k.buyer_id
      WHERE k.event_id = ${ev.id} AND k.status <> 'void' ORDER BY k.created_at DESC LIMIT 200`,
  ]);
  const t = tot[0];
  const c = cx[0];
  const cancelled = !!c?.cancelled_at;
  return json({
    event: {
      id: ev.id, slug: ev.slug, url: `${appUrl()}/evenements/${ev.slug}`, title: ev.title, description: ev.description, kind: ev.kind,
      venue: ev.venue, city: ev.city, startsAt: ev.starts_at, coverUrl: ev.cover_url, nominative: ev.nominative, details: ev.details ?? {}, status: ev.status,
    },
    types: types.map((x) => ({ id: x.id, name: x.name, priceUsdCents: x.price_usd_cents, quantity: x.quantity, sold: x.sold, held: x.held })),
    stats: { sold: t.sold, used: t.used, gross: t.gross, commission: t.commission, net: t.gross - t.commission },
    cancelled: cancelled ? { reason: c.cancel_reason, refunded: c.refunded, refundedUsdCents: c.refunded_cents } : null,
    lockNominative: t.sold > 0,
    canCancel: !cancelled && ev.status !== "cancelled" && (ev.status === "published" || t.sold > 0) && new Date(ev.starts_at).getTime() > Date.now(),
    commission: commissionLabel(settings.ticketing),
    buyers,
  });
});
