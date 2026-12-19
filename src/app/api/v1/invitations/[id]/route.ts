import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { getT } from "@/lib/i18n-server";
import { getOwnedInvitation } from "@/lib/invitations";
import { deletePhotos } from "@/lib/purge";
import { assertSameOrigin, audit, HttpError, rateLimit } from "@/lib/security";

export { GET } from "../../../m/invitations/[id]/route";

// Supprime un brouillon non payé (et ses photos). Une invitation payée suit la procédure habituelle (remboursement éventuel).
export const DELETE = handle(async (req, ctx) => {
  assertSameOrigin(req);
  const t = await getT();
  const user = await requireApiUser();
  await rateLimit(`inv-del:${user.id}`, 30, 3600);
  const { id } = (await ctx.params) as { id: string };
  const inv = await getOwnedInvitation(id, user.id);
  if (inv.status !== "unpaid") throw new HttpError(409, t("Seul un brouillon non payé peut être supprimé ici", "Only an unpaid draft can be deleted here"));
  await deletePhotos(inv.id);
  await q`UPDATE orders SET status = 'cancelled' WHERE id = ${inv.order_id} AND user_id = ${user.id} AND status IN ('pending','failed')`;
  await q`DELETE FROM invitations WHERE id = ${inv.id} AND user_id = ${user.id} AND status = 'unpaid'`;
  await audit(user.id, "invitation.draft_deleted", "invitation", inv.id);
  return json({ ok: true });
});
