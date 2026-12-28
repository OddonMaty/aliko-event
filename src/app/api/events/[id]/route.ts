import { requireApiUser, getCurrentUser } from "@/lib/auth";
import { getSql, q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, HttpError } from "@/lib/security";
import { assertOwner, findEvent, ticketTypes } from "@/lib/ticketing";
import { z } from "zod";
import { cleanDetails } from "@/lib/event-details";
import { eventSchema } from "@/lib/event-schema";
import { notifyEventChanged } from "@/lib/refunds";

// Détail public d'un événement publié (le propriétaire voit aussi ses brouillons).
export const GET = handle(async (_req, ctx) => {
  const { id } = await ctx.params;
  const ev = await findEvent(id);
  if (!ev) throw new HttpError(404, "Événement introuvable");
  if (ev.status !== "published") {
    const u = await getCurrentUser();
    if (!u || (u.id !== ev.organizer_id && u.role !== "admin")) throw new HttpError(404, "Événement introuvable");
  }
  const types = await ticketTypes(ev.id);
  return json({
    event: { id: ev.id, slug: ev.slug, title: ev.title, description: ev.description, kind: ev.kind, venue: ev.venue, city: ev.city, startsAt: ev.starts_at, coverUrl: ev.cover_url, nominative: ev.nominative, details: ev.details ?? {}, status: ev.status },
    types: types.map((t) => ({ id: t.id, name: t.name, priceUsdCents: t.price_usd_cents, left: t.left })),
  });
});

const patch = eventSchema.partial({ title: true, kind: true, startsAt: true, types: true, coverUrl: true }).extend({ status: z.enum(["draft", "published"]).optional() });

// Modification par l'organisateur : infos, types de billets, publication.
export const PUT = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  const { id } = await ctx.params;
  const ev = await assertOwner(id, user.id, user.role);
  const b = patch.parse(await readJson(req));
  const sql = getSql();
  if (ev.status === "cancelled" && (await q<{ c: Date | null }>`SELECT cancelled_at AS c FROM events WHERE id = ${ev.id}`)[0]?.c) throw new HttpError(400, "Cet événement est annulé : il ne peut plus être modifié");

  if (b.types) {
    const current = await ticketTypes(ev.id);
    const keep = new Set(b.types.filter((t) => t.id).map((t) => t.id));
    for (const c of current) {
      if (!keep.has(c.id) && c.sold + c.held > 0) throw new HttpError(400, `Le billet « ${c.name} » a déjà été vendu : il ne peut pas être supprimé`);
    }
    const stmts = [];
    for (const c of current) if (!keep.has(c.id)) stmts.push(sql`DELETE FROM ticket_types WHERE id = ${c.id}`);
    b.types.forEach((t, i) => {
      if (t.id) {
        const cur = current.find((c) => c.id === t.id);
        if (!cur) throw new HttpError(400, "Billet inconnu");
        if (t.quantity < cur.sold + cur.held) throw new HttpError(400, `« ${t.name} » : au moins ${cur.sold + cur.held} places déjà vendues ou réservées`);
        stmts.push(sql`UPDATE ticket_types SET name = ${t.name}, price_usd_cents = ${t.priceUsdCents}, quantity = ${t.quantity}, position = ${i} WHERE id = ${t.id} AND event_id = ${ev.id}`);
      } else {
        stmts.push(sql`INSERT INTO ticket_types (event_id, name, price_usd_cents, quantity, position) VALUES (${ev.id}, ${t.name}, ${t.priceUsdCents}, ${t.quantity}, ${i})`);
      }
    });
    if (stmts.length) await sql.transaction(stmts);
  }

  if ((b.status ?? ev.status) === "published" && !(b.coverUrl ?? ev.cover_url)) throw new HttpError(400, "Ajoutez l'affiche de l'événement avant de le publier");
  if (b.status === "published") {
    const n = await q<{ c: number }>`SELECT count(*)::int AS c FROM ticket_types WHERE event_id = ${ev.id}`;
    if (!n[0].c) throw new HttpError(400, "Ajoutez au moins un type de billet avant de publier");
  }

  // Le mode nominatif ne change plus dès qu'un billet est vendu (les billets existants resteraient incohérents).
  let nominative = ev.nominative;
  if (b.nominative !== undefined && b.nominative !== ev.nominative) {
    const s = await q<{ c: number }>`SELECT count(*)::int AS c FROM tickets WHERE event_id = ${ev.id}`;
    if (s[0].c > 0) throw new HttpError(400, "Des billets sont déjà vendus : le mode nominatif ne peut plus être modifié");
    nominative = b.nominative;
  }

  await q`UPDATE events SET
      title = ${b.title ?? ev.title}, description = ${b.description ?? ev.description}, kind = ${b.kind ?? ev.kind},
      venue = ${b.venue ?? ev.venue}, city = ${b.city ?? ev.city},
      starts_at = ${b.startsAt ?? ev.starts_at}, cover_url = ${b.coverUrl ?? ev.cover_url},
      nominative = ${nominative}, status = ${b.status ?? ev.status}, details = ${JSON.stringify(b.details !== undefined ? cleanDetails(b.details) : ev.details ?? {})}::jsonb, updated_at = now()
    WHERE id = ${ev.id}`;
  // Billets déjà vendus : on prévient les acheteurs si la date ou le lieu change.
  const changed: string[] = [];
  if (b.startsAt && Date.parse(b.startsAt) !== Date.parse(ev.starts_at)) changed.push("la date");
  if (b.venue !== undefined && b.venue !== ev.venue) changed.push("le lieu");
  if (b.city !== undefined && b.city !== ev.city) changed.push("la ville");
  if (changed.length && (b.status ?? ev.status) === "published") void notifyEventChanged(ev.id, changed);
  return json({ ok: true });
});
