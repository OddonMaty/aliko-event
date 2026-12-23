import Link from "next/link";
import { notFound } from "next/navigation";
import { Eye, EyeOff, Plus, Trash2, X } from "lucide-react";

import { AdminHotelPhotos } from "@/components/admin-hotel-photos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { q } from "@/lib/db";
import { type HotelRow, MAX_HOTEL_PHOTOS, type RoomRow } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { ConfirmButton } from "../../confirm-button";
import { addHotelManager, deleteHotel, deleteRoom, removeHotelManager, saveRoom, toggleHotel } from "../../hotel-actions";
import { HotelForm } from "../../hotel-form";
import { PageTitle, Panel } from "../../ui";

export const dynamic = "force-dynamic";

export default async function AdminHotel({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; created?: string }> }) {
  const t = await getT();
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const h = (await q<HotelRow>`SELECT id::text AS id, name, city, address, description, stars, phone, whatsapp, email, amenities, photos, published FROM hotels WHERE id = ${id}`)[0];
  if (!h) notFound();
  const rooms = await q<RoomRow>`SELECT id::text AS id, hotel_id::text AS hotel_id, name, description, price_usd_cents, capacity FROM hotel_rooms WHERE hotel_id = ${id} ORDER BY price_usd_cents`;
  const managers = await q<{ user_id: string; name: string; email: string }>`SELECT u.id::text AS user_id, u.name, u.email FROM user_roles r JOIN users u ON u.id = r.user_id WHERE r.role = 'hotelier' AND r.scope_id = ${id} ORDER BY u.name`;
  const ready = h.photos.length > 0 && rooms.length > 0;

  return (
    <>
      <PageTitle title={h.name} hint={`${h.city} · ${h.stars}★`}>
        <Link href="/admin/hotels" className="text-primary text-xs underline-offset-4 hover:underline">{t("← Tous les hôtels", "← All hotels")}</Link>
      </PageTitle>
      {(sp.saved || sp.created) && <p className="bg-accent/40 mb-4 rounded-lg border p-3 text-sm">{sp.created ? t("Hôtel créé. Ajoutez maintenant des photos et des chambres, puis publiez-le.", "Hotel created. Now add photos and rooms, then publish it.") : t("Modifications enregistrées.", "Changes saved.")}</p>}

      <div className="space-y-6">
        <Panel
          title={h.published ? t("Visible sur le site et l'app", "Visible on the site and app") : t("Masqué : les clients ne le voient pas", "Hidden: customers cannot see it")}
          hint={!ready && !h.published ? t("Conseil : ajoutez au moins une photo et une chambre avant de publier.", "Tip: add at least one photo and one room before publishing.") : undefined}
          action={
            <form action={toggleHotel} className="flex gap-2">
              <input type="hidden" name="hotelId" value={h.id} />
              <input type="hidden" name="publish" value={h.published ? "0" : "1"} />
              <Button type="submit" variant={h.published ? "outline" : "default"} size="sm">{h.published ? <><EyeOff className="size-4" />{t("Masquer", "Hide")}</> : <><Eye className="size-4" />{t("Publier", "Publish")}</>}</Button>
            </form>
          }
        >
          <p className="text-muted-foreground text-sm">{h.published ? <Link href={`/hotels/${h.id}`} className="text-primary underline-offset-4 hover:underline">{t("Voir la page publique", "View the public page")}</Link> : t("Publiez quand la fiche est complète.", "Publish when the listing is complete.")}</p>
        </Panel>

        <Panel title={t("Informations", "Details")}><HotelForm hotel={h} /></Panel>

        <Panel title={t("Photos", "Photos")} hint={t(`${MAX_HOTEL_PHOTOS} maximum, 4 Mo chacune. La première est la photo de couverture.`, `${MAX_HOTEL_PHOTOS} max, 4 MB each. The first is the cover photo.`)}>
          <AdminHotelPhotos hotelId={h.id} photos={h.photos} max={MAX_HOTEL_PHOTOS} />
        </Panel>

        <Panel title={t("Chambres et tarifs", "Rooms and rates")} hint={t("Prix par nuit en dollars (USD). Le client paie à l'hôtel.", "Price per night in USD. The customer pays at the hotel.")}>
          <ul className="divide-y">
            {rooms.map((r) => (
              <li key={r.id} className="py-3 first:pt-0">
                <form action={saveRoom} className="grid gap-2 sm:grid-cols-[1fr_110px_90px_auto] sm:items-end">
                  <input type="hidden" name="hotelId" value={h.id} />
                  <input type="hidden" name="roomId" value={r.id} />
                  <div className="space-y-1"><Label className="text-xs">{t("Nom", "Name")}</Label><Input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></div>
                  <div className="space-y-1"><Label className="text-xs">{t("Prix / nuit ($)", "Price / night ($)")}</Label><Input name="price" type="number" step="0.01" min={0} defaultValue={(r.price_usd_cents / 100).toFixed(2)} required /></div>
                  <div className="space-y-1"><Label className="text-xs">{t("Pers.", "Guests")}</Label><Input name="capacity" type="number" min={1} max={20} defaultValue={r.capacity} required /></div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" variant="outline">{t("Enregistrer", "Save")}</Button>
                    <ConfirmButton message={t("Supprimer cette chambre ?", "Delete this room?")} formAction={deleteRoom} variant="ghost" size="sm" aria-label={t("Supprimer", "Delete")}><Trash2 className="size-4" /></ConfirmButton>
                  </div>
                  <div className="space-y-1 sm:col-span-4"><Input name="description" defaultValue={r.description} maxLength={500} placeholder={t("Description (lit, vue, équipements…)", "Description (bed, view, features…)")} /></div>
                </form>
              </li>
            ))}
          </ul>
          <form action={saveRoom} className="mt-4 grid gap-2 border-t pt-4 sm:grid-cols-[1fr_110px_90px_auto] sm:items-end">
            <input type="hidden" name="hotelId" value={h.id} />
            <div className="space-y-1"><Label className="text-xs">{t("Nouvelle chambre", "New room")}</Label><Input name="name" required minLength={2} maxLength={80} placeholder={t("Chambre standard", "Standard room")} /></div>
            <div className="space-y-1"><Label className="text-xs">{t("Prix / nuit ($)", "Price / night ($)")}</Label><Input name="price" type="number" step="0.01" min={0} required /></div>
            <div className="space-y-1"><Label className="text-xs">{t("Pers.", "Guests")}</Label><Input name="capacity" type="number" min={1} max={20} defaultValue={2} required /></div>
            <Button type="submit" size="sm">{t("Ajouter", "Add")}</Button>
            <div className="sm:col-span-4"><Input name="description" maxLength={500} placeholder={t("Description (facultatif)", "Description (optional)")} /></div>
          </form>
        </Panel>

        <Panel title={t("Gestionnaires de l'hôtel", "Hotel managers")} hint={t("Un gestionnaire voit les demandes de cet hôtel dans l'app (Créer > Mon hôtel), les confirme ou les refuse, modifie les chambres et vérifie les bons à l'arrivée.", "A manager sees this hotel's requests in the app (Create > My hotel), confirms or declines them, edits rooms and checks vouchers on arrival.")}>
          <ul className="divide-y text-sm">
            {managers.length === 0 && <li className="text-muted-foreground py-2">{t("Aucun gestionnaire : les demandes restent traitées par l'administration.", "No manager: requests are handled by the administration.")}</li>}
            {managers.map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="truncate font-medium">{m.name}</p><p className="text-muted-foreground truncate text-xs">{m.email}</p></div>
                <form action={removeHotelManager}>
                  <input type="hidden" name="hotelId" value={h.id} /><input type="hidden" name="userId" value={m.user_id} />
                  <Button type="submit" variant="outline" size="sm" aria-label={t("Retirer", "Remove")}><X className="size-4" /></Button>
                </form>
              </li>
            ))}
          </ul>
          <form action={addHotelManager} className="mt-3 flex flex-wrap items-end gap-2 border-t pt-3">
            <input type="hidden" name="hotelId" value={h.id} />
            <div className="space-y-1"><Label className="text-xs" htmlFor="mgr-email">{t("E-mail du compte à nommer gestionnaire", "Account email to make manager")}</Label><Input id="mgr-email" name="email" type="email" required maxLength={200} className="w-64" /></div>
            <Button type="submit" size="sm"><Plus className="size-4" />{t("Nommer gestionnaire", "Make manager")}</Button>
          </form>
        </Panel>

        <Panel title={t("Supprimer l'hôtel", "Delete hotel")} hint={t("Supprime aussi ses chambres, photos et réservations. Préférez « Masquer » pour le retirer temporairement.", "Also deletes its rooms, photos and bookings. Prefer \"Hide\" to remove it temporarily.")}>
          <form action={deleteHotel}>
            <input type="hidden" name="hotelId" value={h.id} />
            <ConfirmButton message={t("Supprimer définitivement cet hôtel et ses réservations ?", "Permanently delete this hotel and its bookings?")} variant="destructive" size="sm">{t("Supprimer définitivement", "Delete permanently")}</ConfirmButton>
          </form>
        </Panel>
      </div>
    </>
  );
}
