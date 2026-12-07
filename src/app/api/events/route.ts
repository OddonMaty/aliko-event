import { randomBytes } from "node:crypto";
import { requireApiUser } from "@/lib/auth";
import { getSql, q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { eventSchema } from "@/lib/event-schema";
import { assertSameOrigin, rateLimit } from "@/lib/security";

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "evenement";

// Liste publique des événements publiés à venir (avec le prix « dès »).
export const GET = handle(async () => {
  const rows = await q`
    SELECT e.id::text AS id, e.slug, e.title, e.kind, e.venue, e.city, e.starts_at::text AS "startsAt", e.cover_url AS "coverUrl", e.nominative,
      COALESCE((SELECT min(price_usd_cents) FROM ticket_types t WHERE t.event_id = e.id), 0)::int AS "fromUsdCents"
    FROM events e WHERE e.status = 'published' AND e.starts_at > now() - interval '1 day'
    ORDER BY e.starts_at LIMIT 100`;
  return json({ events: rows }, 200, { "Cache-Control": "public, max-age=30, s-maxage=30" });
});

// Création d'un événement par un organisateur : l'affiche est obligatoire, la vente s'ouvre aussitôt (publié).
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`event-create:${user.id}`, 20, 3600);
  const b = eventSchema.parse(await readJson(req));
  const slug = `${slugify(b.title)}-${randomBytes(3).toString("hex")}`;
  const sql = getSql();
  const [ins] = await sql.transaction([
    sql`INSERT INTO events (organizer_id, slug, title, description, kind, venue, city, starts_at, cover_url, nominative, status)
        VALUES (${user.id}, ${slug}, ${b.title}, ${b.description}, ${b.kind}, ${b.venue}, ${b.city}, ${b.startsAt}, ${b.coverUrl}, ${b.nominative}, 'published') RETURNING id::text AS id`,
  ]);
  const id = (ins as { id: string }[])[0].id;
  await sql.transaction(b.types.map((t, i) => sql`INSERT INTO ticket_types (event_id, name, price_usd_cents, quantity, position) VALUES (${id}, ${t.name}, ${t.priceUsdCents}, ${t.quantity}, ${i})`));
  return json({ id, slug });
});
