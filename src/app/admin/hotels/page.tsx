import Link from "next/link";

import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { HotelForm } from "../hotel-form";
import { PageTitle, Panel } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminHotels() {
  const t = await getT();
  const rows = await q<{ id: string; name: string; city: string; stars: number; published: boolean; rooms: number; photos: number; pending: number }>`
    SELECT h.id::text AS id, h.name, h.city, h.stars, h.published,
      (SELECT count(*)::int FROM hotel_rooms r WHERE r.hotel_id = h.id) AS rooms,
      jsonb_array_length(h.photos)::int AS photos,
      (SELECT count(*)::int FROM hotel_bookings b WHERE b.hotel_id = h.id AND b.status = 'pending') AS pending
    FROM hotels h ORDER BY h.created_at DESC LIMIT 200`;
  return (
    <>
      <PageTitle title={t("Hôtels", "Hotels")} hint={t("Ajoutez les hôtels partenaires, leurs chambres et leurs photos. Un hôtel n'apparaît qu'une fois publié.", "Add partner hotels, their rooms and photos. A hotel only appears once published.")} />
      <div className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{t("Aucun hôtel. Ajoutez le premier ci-dessous.", "No hotels. Add the first one below.")}</p>
        ) : rows.map((h) => (
          <Link key={h.id} href={`/admin/hotels/${h.id}`} className="bg-card hover:bg-accent/30 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4">
            <div className="min-w-0">
              <p className="font-medium">{h.name} <span className="text-muted-foreground font-normal">· {h.city} · {h.stars}★</span></p>
              <p className="text-muted-foreground text-xs">{t(`${h.rooms} chambre(s) · ${h.photos} photo(s)`, `${h.rooms} room(s) · ${h.photos} photo(s)`)}{h.pending ? ` · ${h.pending} ${t("demande(s) en attente", "pending request(s)")}` : ""}</p>
            </div>
            <span className={h.published ? "text-emerald-600 text-xs" : "text-muted-foreground text-xs"}>{h.published ? t("Publié", "Published") : t("Masqué", "Hidden")}</span>
          </Link>
        ))}
      </div>
      <div className="mt-6">
        <Panel title={t("Ajouter un hôtel", "Add a hotel")} hint={t("Après la création, ajoutez les photos et les chambres, puis publiez.", "After creating it, add photos and rooms, then publish.")}>
          <HotelForm />
        </Panel>
      </div>
    </>
  );
}
