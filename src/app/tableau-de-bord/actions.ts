"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { deleteInvitationForUser } from "@/lib/invitation-delete";

/** Supprime (ou annule, si le paiement n'a pas eu lieu) une invitation de l'utilisateur connecté. */
export async function deleteMyInvitation(fd: FormData) {
  const t = await getT();
  const user = await requireUser("/tableau-de-bord");
  const invId = String(fd.get("invitationId") ?? "");
  if (!isUuid(invId)) throw new Error(t("Identifiant invalide", "Invalid identifier"));

  const [inv] = await q<{ id: string; status: string; order_id: string | null }>`
    SELECT id, status, order_id FROM invitations WHERE id = ${invId} AND user_id = ${user.id}`;
  if (!inv) throw new Error(t("Invitation introuvable", "Invitation not found"));

  // Une invitation suspendue par la modération ne peut pas être supprimée par son propriétaire (elle sert de preuve).
  if (inv.status === "suspended") throw new Error(t("Cette invitation est suspendue : contactez le support.", "This invitation is suspended: please contact support."));

  await deleteInvitationForUser(user, inv);
  revalidatePath("/tableau-de-bord");
}
