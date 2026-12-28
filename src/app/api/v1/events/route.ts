import { randomBytes } from "node:crypto";
import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { cleanDetails } from "@/lib/event-details";
import { eventSchema } from "@/lib/event-schema";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, audit, rateLimit } from "@/lib/security";

const slugify = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "evenement";

const schema = eventSchema.extend({ status: z.enum(["draft", "published"]).default("published") });

// Création d'un événement depuis l'app : brouillon ou mise en vente immédiate. L'affiche reste obligatoire.
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`event-create:${user.id}`, 20, 3600);
  const b = schema.parse(await readJson(req));
  const slug = `${slugify(b.title)}-${randomBytes(3).toString("hex")}`;
  const sql = getSql();
  const [ins] = await sql.transaction([
    sql`INSERT INTO events (organizer_id, slug, title, description, kind, venue, city, starts_at, cover_url, nominative, status, details)
        VALUES (${user.id}, ${slug}, ${b.title}, ${b.description}, ${b.kind}, ${b.venue}, ${b.city}, ${b.startsAt}, ${b.coverUrl}, ${b.nominative}, ${b.status}, ${JSON.stringify(cleanDetails(b.details))}::jsonb) RETURNING id::text AS id`,
  ]);
  const id = (ins as { id: string }[])[0].id;
  await sql.transaction(b.types.map((t, i) => sql`INSERT INTO ticket_types (event_id, name, price_usd_cents, quantity, position) VALUES (${id}, ${t.name}, ${t.priceUsdCents}, ${t.quantity}, ${i})`));
  await audit(user.id, "event.created", "event", id, { status: b.status, via: "app" });
  return json({ id, slug });
});
