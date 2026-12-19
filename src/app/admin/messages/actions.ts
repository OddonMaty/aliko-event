"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin";
import { q } from "@/lib/db";
import { audit } from "@/lib/security";

/** Marque un message de contact comme traité (ou à nouveau en attente). */
export async function setMessageStatus(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const status = formData.get("status") === "done" ? "done" : "new";
  if (!Number.isInteger(id) || id <= 0) return;
  await q`UPDATE contact_messages SET status = ${status} WHERE id = ${id}`;
  await audit(admin.id, "admin.contact_message", "contact_message", String(id), { status });
  revalidatePath("/admin/messages");
}
