import { requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation } from "@/lib/invitations";
import { deleteInvitationForUser, NOT_DELETABLE } from "@/lib/invitation-delete";
import { assertSameOrigin, HttpError, rateLimit } from "@/lib/security";

export { GET } from "../../../m/invitations/[id]/route";

// Supprime une invitation du client. Un brouillon non payé disparaît simplement ; une invitation payée est supprimée
// définitivement et l'administration en est avertie (remboursement éventuel, voir la commande).
export const DELETE = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-del:${user.id}`, 30, 3600);
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  if (NOT_DELETABLE.has(inv.status)) throw new HttpError(403, t("Cette invitation est suspendue : contactez le support.", "This invitation is suspended: please contact support."));
  await deleteInvitationForUser(user, inv);
  return json({ ok: true });
});
