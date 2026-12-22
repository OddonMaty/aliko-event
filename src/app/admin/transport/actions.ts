"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { grantRole, revokeRole } from "@/lib/roles";
import { audit } from "@/lib/security";

/** Nomme un gestionnaire de compagnie (rôle transport_company) à partir de l'e-mail de son compte. */
export async function addCompanyManager(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const companyId = String(fd.get("companyId") ?? "");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!isUuid(companyId)) throw new Error(t("Compagnie invalide", "Invalid company"));
  const c = await q`SELECT 1 FROM transport_companies WHERE id = ${companyId}::uuid`;
  if (!c[0]) throw new Error(t("Compagnie introuvable", "Company not found"));
  const u = (await q<{ id: string }>`SELECT id::text AS id FROM users WHERE lower(email) = ${email} AND disabled_at IS NULL`)[0];
  if (!u) throw new Error(t("Aucun compte avec cet e-mail : la personne doit d'abord s'inscrire dans l'app", "No account with this email: the person must sign up in the app first"));
  await grantRole(u.id, "transport_company", admin.id, companyId);
  revalidatePath("/admin/transport");
}

export async function removeCompanyMember(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const companyId = String(fd.get("companyId") ?? "");
  const userId = String(fd.get("userId") ?? "");
  const role = String(fd.get("role") ?? "");
  if (!isUuid(companyId) || !isUuid(userId)) throw new Error(t("Identifiant invalide", "Invalid identifier"));
  if (role !== "transport_company" && role !== "boarding_agent") throw new Error(t("Rôle invalide", "Invalid role"));
  await revokeRole(userId, role, admin.id, companyId);
  revalidatePath("/admin/transport");
}

/** Consigne qu'un remboursement de voyage a bien été rendu à l'acheteur (le virement se fait chez l'opérateur). */
export async function markTransportRefundDone(fd: FormData) {
  const admin = await requireAdmin();
  const t = await getT();
  const orderId = String(fd.get("orderId") ?? "");
  if (!isUuid(orderId)) throw new Error(t("Identifiant invalide", "Invalid identifier"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 200) || null;
  await q`UPDATE transport_orders SET refund_done_at = now(), refund_note = ${note} WHERE id = ${orderId}::uuid AND status = 'refunded' AND refund_done_at IS NULL`;
  await audit(admin.id, "admin.transport.refund.done", "transport_order", orderId);
  revalidatePath("/admin/transport");
}
