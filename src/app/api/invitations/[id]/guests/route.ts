import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { getSql, q } from "@/lib/db";
import { newGuestToken } from "@/lib/guests";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation, isUuid } from "@/lib/invitations";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

const schemaFor = (t: (fr: string, en: string) => string) =>
  z.object({
    names: z.array(z.string().trim().min(2, t("Chaque nom doit faire au moins 2 caractères", "Each name must be at least 2 characters long")).max(80)).min(1).max(100),
    partyType: z.enum(["single", "couple"]).default("single"),
  });

const patchSchema = z.object({
  guestId: z.string(),
  partyType: z.enum(["single", "couple"]).optional(),
  name: z.string().trim().min(2).max(80).optional(),
});

// Ajout d'invités nommés (un lien personnel + un pass QR chacun).
export const POST = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`guests:${user.id}`, 60, 3600);
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  if (inv.status !== "draft" && inv.status !== "published") throw new HttpError(403, t("Modification impossible", "Could not update"));

  const { names, partyType } = schemaFor(t).parse(await readJson(req));
  // Dédoublonne (sans tenir compte de la casse) et nettoie les espaces.
  const seen = new Set<string>();
  const clean = names
    .map((n) => n.replace(/\s+/g, " ").trim())
    .filter((n) => {
      const k = n.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  const cap = inv.guest_limit;
  const count = await q<{ n: number }>`SELECT count(*)::int AS n FROM guests WHERE invitation_id = ${inv.id}`;
  const current = count[0]?.n ?? 0;
  if (current + clean.length > cap) {
    throw new HttpError(409, t(`Votre invitation permet ${cap} invités (${current} déjà ajoutés).`, `Your invitation allows ${cap} guests (${current} already added).`));
  }

  const sql = getSql();
  await sql.transaction(clean.map((name) => sql`INSERT INTO guests (invitation_id, name, token, party_type) VALUES (${inv.id}, ${name}, ${newGuestToken()}, ${partyType})`));
  await audit(user.id, "guests.added", "invitation", inv.id, { count: clean.length });
  return json({ ok: true, added: clean.length });
});

export const DELETE = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  const guestId = new URL(req.url).searchParams.get("guestId") ?? "";
  if (!isUuid(guestId)) throw new HttpError(400, t("Invité invalide", "Invalid guest"));
  await q`DELETE FROM guests WHERE id = ${guestId} AND invitation_id = ${inv.id}`;
  return json({ ok: true });
});

// Modifie un invité : son type (seul(e) / en couple) et/ou son nom.
export const PATCH = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  const body = patchSchema.parse(await readJson(req));
  if (!isUuid(body.guestId)) throw new HttpError(400, t("Invité invalide", "Invalid guest"));
  if (body.partyType === undefined && body.name === undefined) throw new HttpError(400, t("Rien à modifier", "Nothing to update"));
  const name = body.name?.replace(/\s+/g, " ").trim();
  await q`
    UPDATE guests SET party_type = COALESCE(${body.partyType ?? null}, party_type), name = COALESCE(${name ?? null}, name)
    WHERE id = ${body.guestId} AND invitation_id = ${inv.id}`;
  return json({ ok: true });
});
