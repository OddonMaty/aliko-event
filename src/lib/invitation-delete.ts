import { q } from "@/lib/db";
import { esc, layout, button, sendEmail } from "@/lib/email";
import { deletePhotos } from "@/lib/purge";
import { audit } from "@/lib/security";
import { appUrl } from "@/lib/utils";

/** Statuts qui empêchent le propriétaire de supprimer lui-même (la modération garde la preuve). */
export const NOT_DELETABLE = new Set(["suspended"]);

/**
 * Supprime (ou annule, si le paiement n'a pas eu lieu) l'invitation d'un utilisateur : site et app passent ici.
 * Une commande payée est conservée pour la comptabilité et signalée à l'administration (remboursement éventuel).
 */
export async function deleteInvitationForUser(user: { id: string; name: string; email: string }, inv: { id: string; status: string; order_id: string | null }) {
  if (inv.status === "awaiting_payment" || inv.status === "unpaid") {
    if (inv.order_id) await q`UPDATE orders SET status = 'cancelled' WHERE id = ${inv.order_id} AND status IN ('pending','failed')`;
  }
  let paidRef: string | null = null;
  if (inv.status !== "awaiting_payment" && inv.status !== "unpaid" && inv.order_id) {
    const o = await q<{ reference: string; payment_method: string }>`
      UPDATE orders SET invitation_deleted_at = now() WHERE id = ${inv.order_id} AND status = 'paid' RETURNING reference, payment_method`;
    if (o[0] && o[0].payment_method !== "test") paidRef = o[0].reference;
  }
  await deletePhotos(inv.id);
  // Les réponses, invités et mots doux partent avec l'invitation (ON DELETE CASCADE).
  await q`DELETE FROM invitations WHERE id = ${inv.id} AND user_id = ${user.id}`;
  const cancelled = inv.status === "awaiting_payment" || inv.status === "unpaid";
  await audit(user.id, cancelled ? "invitation.cancel" : "invitation.delete", "invitation", inv.id);
  if (paidRef) {
    try {
      const admins = await q<{ email: string }>`SELECT email FROM users WHERE role = 'admin' AND disabled_at IS NULL`;
      const html = layout("Invitation supprimée par un client", `<p>${esc(user.name)} (${esc(user.email)}) a supprimé une invitation payée. Référence de la commande : <strong>${esc(paidRef)}</strong>.</p><p>Décidez s'il faut rembourser le client.</p>${button(`${appUrl()}/admin/commandes?q=${encodeURIComponent(paidRef)}`, "Ouvrir la commande")}`);
      await Promise.all(admins.map((a) => sendEmail(a.email, "Invitation supprimée : remboursement à examiner", html)));
    } catch {
      /* la suppression ne doit pas échouer à cause d'un e-mail */
    }
  }
}
