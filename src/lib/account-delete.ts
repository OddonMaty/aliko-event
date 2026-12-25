import { randomBytes } from "node:crypto";

import bcrypt from "bcryptjs";

import { getSql, q } from "./db";
import { deleteInvitationForUser } from "./invitation-delete";
import { organizerBalance } from "./payouts";
import { audit, HttpError } from "./security";

/**
 * Suppression d'un compte (exigence des stores : possible depuis l'app, et décrite sur une page publique).
 * Le compte est anonymisé et désactivé plutôt qu'effacé : les commandes, billets, manifestes de voyage et versements
 * restent pour la comptabilité et les obligations légales, sans nom ni e-mail. Tout le reste part (invitations,
 * brouillons, appareils, rôles, coordonnées de versement, demandes d'hôtel à venir).
 */
export async function deleteAccount(user: { id: string; name: string; email: string; role: string; roles: string[] }, password: string): Promise<void> {
  if (user.role === "admin" || user.roles.includes("admin")) throw new HttpError(403, "Un compte administrateur ne peut pas être supprimé depuis l'app");
  const row = (await q<{ password_hash: string }>`SELECT password_hash FROM users WHERE id = ${user.id} AND disabled_at IS NULL`)[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) throw new HttpError(403, "Mot de passe incorrect");

  const sold = await q`
    SELECT 1 FROM events e JOIN tickets k ON k.event_id = e.id AND k.status = 'valid'
    WHERE e.organizer_id = ${user.id} AND e.starts_at > now() LIMIT 1`;
  if (sold[0]) throw new HttpError(409, "Vous organisez un événement à venir avec des billets vendus : annulez-le (remboursement des acheteurs) ou attendez sa date avant de supprimer votre compte");

  // Des ventes de billets non encore versées : on ne supprime pas avant d'avoir payé l'organisateur.
  const bal = await organizerBalance(user.id);
  if (bal.net - bal.paid > 0) throw new HttpError(409, "Il reste des ventes de billets à vous verser : contactez info@alikoevent.com avant de supprimer votre compte");

  // Invitations (photos, invités, réponses, mots doux) : même logique que la suppression d'une invitation par son propriétaire.
  const invs = await q<{ id: string; status: string; order_id: string | null }>`SELECT id::text AS id, status, order_id::text AS order_id FROM invitations WHERE user_id = ${user.id}`;
  for (const inv of invs) {
    if (inv.status === "suspended") continue; // la modération garde la preuve ; elle suivra le compte anonymisé
    await deleteInvitationForUser(user, inv);
  }

  const hash = await bcrypt.hash(randomBytes(24).toString("hex"), 10);
  const sql = getSql();
  await sql.transaction([
    sql`DELETE FROM push_subscriptions WHERE user_id = ${user.id}`,
    sql`DELETE FROM password_resets WHERE user_id = ${user.id}`,
    sql`DELETE FROM user_roles WHERE user_id = ${user.id}`,
    sql`DELETE FROM organizer_payout_info WHERE user_id = ${user.id}`,
    sql`DELETE FROM events e WHERE e.organizer_id = ${user.id} AND NOT EXISTS (SELECT 1 FROM tickets k WHERE k.event_id = e.id)`,
    sql`UPDATE hotel_bookings SET status = 'cancelled', updated_at = now() WHERE user_id = ${user.id} AND status IN ('pending','confirmed') AND check_out >= current_date`,
    sql`UPDATE hotel_bookings SET guest_name = 'Compte supprimé', phone = '', note = '' WHERE user_id = ${user.id}`,
    sql`UPDATE orders SET phone = NULL WHERE user_id = ${user.id}`,
    sql`UPDATE users SET email = ${`deleted-${user.id}@deleted.invalid`}, name = 'Compte supprimé', phone = NULL, password_hash = ${hash}, email_verified_at = NULL, disabled_at = now() WHERE id = ${user.id}`,
  ]);
  await audit(user.id, "account.delete", "user", user.id);
}
