import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { isGuestLimit, TIERS } from "@/lib/catalog";
import { enforceTierLimits } from "@/lib/content";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation, parseStoredContent } from "@/lib/invitations";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";
import { loadCatalog } from "@/lib/settings";

const schema = z.object({
  tier: z.enum(TIERS),
  guests: z.number().int().refine(isGuestLimit, "Nombre d'invités non proposé"),
});

// Choisit la formule et le nombre d'invités d'un brouillon non payé (le prix est recalculé par le serveur au paiement).
export const PATCH = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-plan:${user.id}`, 60, 600);
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  if (inv.status !== "unpaid") throw new HttpError(409, t("La formule d'une invitation déjà payée ne peut plus changer", "The plan of an already paid invitation can no longer change"));

  const body = schema.parse(await readJson(req));
  await loadCatalog();
  try {
    enforceTierLimits(parseStoredContent(inv.content), body.tier, t.lang);
  } catch (e) {
    throw new HttpError(400, e instanceof Error ? e.message : t("Limites de la formule dépassées", "Plan limits exceeded"));
  }
  await q`UPDATE invitations SET tier = ${body.tier}, guest_limit = ${body.guests}, updated_at = now() WHERE id = ${inv.id} AND user_id = ${user.id} AND status = 'unpaid'`;
  return json({ ok: true, tier: body.tier, guestLimit: body.guests });
});
