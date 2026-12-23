"use server";

import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin";
import { q } from "@/lib/db";
import { AMENITIES, emailGuestDecision } from "@/lib/hotels";
import { isUuid } from "@/lib/invitations";
import { grantRole, revokeRole } from "@/lib/roles";
import { audit } from "@/lib/security";

const hotelSchema = z.object({
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().max(200).default(""),
  description: z.string().trim().max(3000).default(""),
  stars: z.coerce.number().int().min(1).max(5),
  phone: z.string().trim().max(30).default(""),
  whatsapp: z.string().trim().max(30).default(""),
  email: z.string().trim().max(120).default(""),
});

const fields = (fd: FormData) => Object.fromEntries(["name", "city", "address", "description", "stars", "phone", "whatsapp", "email"].map((k) => [k, String(fd.get(k) ?? "")]));

export async function saveHotel(fd: FormData) {
  const admin = await requireAdmin();
  const h = hotelSchema.parse(fields(fd));
  const amenities = fd.getAll("amenities").map(String).filter((a) => (AMENITIES as readonly string[]).includes(a));
  const hotelId = String(fd.get("hotelId") ?? "");
  if (hotelId) {
    if (!isUuid(hotelId)) throw new Error("Identifiant invalide");
    await q`UPDATE hotels SET name = ${h.name}, city = ${h.city}, address = ${h.address}, description = ${h.description}, stars = ${h.stars},
            phone = ${h.phone}, whatsapp = ${h.whatsapp}, email = ${h.email}, amenities = ${JSON.stringify(amenities)}::jsonb WHERE id = ${hotelId}`;
    await audit(admin.id, "admin.hotel.update", "hotel", hotelId);
    revalidatePath("/admin/hotels");
    revalidatePath("/hotels", "layout");
    redirect(`/admin/hotels/${hotelId}?saved=1`);
  }
  const rows = await q<{ id: string }>`
    INSERT INTO hotels (name, city, address, description, stars, phone, whatsapp, email, amenities, published)
    VALUES (${h.name}, ${h.city}, ${h.address}, ${h.description}, ${h.stars}, ${h.phone}, ${h.whatsapp}, ${h.email}, ${JSON.stringify(amenities)}::jsonb, false)
    RETURNING id::text AS id`;
  await audit(admin.id, "admin.hotel.create", "hotel", rows[0].id);
  redirect(`/admin/hotels/${rows[0].id}?created=1`);
}

export async function toggleHotel(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  if (!isUuid(hotelId)) throw new Error("Identifiant invalide");
  const publish = String(fd.get("publish")) === "1";
  await q`UPDATE hotels SET published = ${publish} WHERE id = ${hotelId}`;
  await audit(admin.id, publish ? "admin.hotel.publish" : "admin.hotel.hide", "hotel", hotelId);
  revalidatePath("/admin/hotels");
  revalidatePath("/hotels", "layout");
}

export async function deleteHotel(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  if (!isUuid(hotelId)) throw new Error("Identifiant invalide");
  const h = (await q<{ photos: string[] }>`SELECT photos FROM hotels WHERE id = ${hotelId}`)[0];
  await q`DELETE FROM hotels WHERE id = ${hotelId}`;
  for (const url of h?.photos ?? []) await del(url).catch(() => undefined);
  await audit(admin.id, "admin.hotel.delete", "hotel", hotelId);
  revalidatePath("/hotels", "layout");
  redirect("/admin/hotels");
}

const roomSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(""),
  price: z.coerce.number().min(0).max(100000),
  capacity: z.coerce.number().int().min(1).max(20),
});

export async function saveRoom(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  if (!isUuid(hotelId)) throw new Error("Identifiant invalide");
  const r = roomSchema.parse({ name: fd.get("name"), description: fd.get("description") ?? "", price: fd.get("price"), capacity: fd.get("capacity") });
  const cents = Math.round(r.price * 100);
  const roomId = String(fd.get("roomId") ?? "");
  if (roomId) {
    if (!isUuid(roomId)) throw new Error("Identifiant invalide");
    await q`UPDATE hotel_rooms SET name = ${r.name}, description = ${r.description}, price_usd_cents = ${cents}, capacity = ${r.capacity} WHERE id = ${roomId} AND hotel_id = ${hotelId}`;
  } else {
    await q`INSERT INTO hotel_rooms (hotel_id, name, description, price_usd_cents, capacity) VALUES (${hotelId}, ${r.name}, ${r.description}, ${cents}, ${r.capacity})`;
  }
  await audit(admin.id, "admin.hotel.room.save", "hotel", hotelId);
  revalidatePath(`/admin/hotels/${hotelId}`);
  revalidatePath("/hotels", "layout");
}

export async function deleteRoom(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  const roomId = String(fd.get("roomId") ?? "");
  if (!isUuid(hotelId) || !isUuid(roomId)) throw new Error("Identifiant invalide");
  await q`DELETE FROM hotel_rooms WHERE id = ${roomId} AND hotel_id = ${hotelId}`;
  await audit(admin.id, "admin.hotel.room.delete", "hotel", hotelId);
  revalidatePath(`/admin/hotels/${hotelId}`);
  revalidatePath("/hotels", "layout");
}

/** Confirme ou refuse une demande, avec un message pour le client ; le client est prévenu par e-mail. */
export async function decideBooking(fd: FormData) {
  const admin = await requireAdmin();
  const bookingId = String(fd.get("bookingId") ?? "");
  if (!isUuid(bookingId)) throw new Error("Identifiant invalide");
  const decision = String(fd.get("decision") ?? "");
  if (decision !== "confirmed" && decision !== "declined") throw new Error("Action inconnue");
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  const rows = await q<{ id: string }>`
    UPDATE hotel_bookings SET status = ${decision}, admin_note = ${note}, updated_at = now()
    WHERE id = ${bookingId} AND status = 'pending' RETURNING id::text AS id`;
  if (!rows[0]) throw new Error("Demande déjà traitée");
  await audit(admin.id, `admin.hotel.booking.${decision}`, "hotel_booking", bookingId);
  await emailGuestDecision(bookingId);
  revalidatePath("/admin", "layout");
}

/** Nomme un gestionnaire d'hôtel (rôle hotelier) à partir de l'e-mail de son compte. */
export async function addHotelManager(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!isUuid(hotelId)) throw new Error("Identifiant invalide");
  const h = await q`SELECT 1 FROM hotels WHERE id = ${hotelId}::uuid`;
  if (!h[0]) throw new Error("Hôtel introuvable");
  const u = (await q<{ id: string }>`SELECT id::text AS id FROM users WHERE lower(email) = ${email} AND disabled_at IS NULL`)[0];
  if (!u) throw new Error("Aucun compte avec cet e-mail : la personne doit d'abord s'inscrire dans l'app");
  await grantRole(u.id, "hotelier", admin.id, hotelId);
  revalidatePath(`/admin/hotels/${hotelId}`);
}

export async function removeHotelManager(fd: FormData) {
  const admin = await requireAdmin();
  const hotelId = String(fd.get("hotelId") ?? "");
  const userId = String(fd.get("userId") ?? "");
  if (!isUuid(hotelId) || !isUuid(userId)) throw new Error("Identifiant invalide");
  await revokeRole(userId, "hotelier", admin.id, hotelId);
  revalidatePath(`/admin/hotels/${hotelId}`);
}
