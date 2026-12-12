import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, MessageCircle, Phone, Star, Users } from "lucide-react";

import { HotelBookingForm } from "@/components/hotel-booking-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { type HotelRow, type RoomRow, todayIso, waLink } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { isUuid } from "@/lib/invitations";
import { formatUsdCents } from "@/lib/money";

export const dynamic = "force-dynamic";

async function load(id: string) {
  if (!isUuid(id)) return null;
  const h = (await q<HotelRow>`SELECT id::text AS id, name, city, address, description, stars, phone, whatsapp, email, amenities, photos, published FROM hotels WHERE id = ${id} AND published`)[0];
  if (!h) return null;
  const rooms = await q<RoomRow>`SELECT id::text AS id, hotel_id::text AS hotel_id, name, description, price_usd_cents, capacity FROM hotel_rooms WHERE hotel_id = ${id} ORDER BY price_usd_cents`;
  return { h, rooms };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = await load((await params).id);
  return d ? { title: `${d.h.name} — ${d.h.city}`, description: d.h.description.slice(0, 150) } : { title: "Hôtel" };
}

export default async function HotelPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const d = await load((await params).id);
  if (!d) notFound();
  const { h, rooms } = d;
  const user = await getCurrentUser();
  const wa = waLink(h.whatsapp);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        {h.photos.length > 0 && (
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4">
            {h.photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p} src={p} alt={h.name} className="aspect-[4/3] h-56 shrink-0 snap-center rounded-xl object-cover sm:h-72" loading="lazy" />
            ))}
          </div>
        )}

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0">
            <div className="text-primary flex items-center gap-0.5">{Array.from({ length: h.stars }, (_, i) => <Star key={i} className="size-4 fill-current" />)}</div>
            <h1 className="mt-1 text-3xl font-semibold">{h.name}</h1>
            <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm"><MapPin className="size-4" />{[h.address, h.city].filter(Boolean).join(", ")}</p>
            {h.description && <p className="mt-4 whitespace-pre-line">{h.description}</p>}

            {h.amenities.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">{h.amenities.map((a) => <span key={a} className="bg-accent/40 rounded-full border px-3 py-1 text-sm">{a}</span>)}</div>
            )}

            <div className="mt-6 flex flex-wrap gap-2">
              {h.phone && <a href={`tel:${h.phone.replace(/[^\d+]/g, "")}`} className="hover:bg-accent inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm"><Phone className="size-4" />{h.phone}</a>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="hover:bg-accent inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm"><MessageCircle className="size-4" />WhatsApp</a>}
            </div>

            <h2 className="mt-8 text-xl font-semibold">{t("Chambres", "Rooms")}</h2>
            {rooms.length === 0 ? (
              <p className="text-muted-foreground mt-2 text-sm">{t("Les chambres seront bientôt détaillées. Vous pouvez déjà envoyer une demande.", "Rooms will be detailed soon. You can already send a request.")}</p>
            ) : (
              <ul className="mt-3 divide-y rounded-xl border">
                {rooms.map((r) => (
                  <li key={r.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs"><Users className="size-3.5" />{t(`${r.capacity} pers. max`, `Up to ${r.capacity} guests`)}</p>
                      {r.description && <p className="text-muted-foreground mt-1 text-sm">{r.description}</p>}
                    </div>
                    <p className="shrink-0 text-right font-semibold tabular-nums">{formatUsdCents(r.price_usd_cents)}<span className="text-muted-foreground block text-xs font-normal">/ {t("nuit", "night")}</span></p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <HotelBookingForm hotelId={h.id} rooms={rooms.map((r) => ({ id: r.id, name: r.name, price: r.price_usd_cents, capacity: r.capacity }))} defaultName={user?.name ?? ""} signedIn={!!user} today={todayIso()} />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
