import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, Star } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { q } from "@/lib/db";
import { listHotels } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Hôtels", description: "Réservez votre hôtel pour vos événements et vos voyages." };
export const dynamic = "force-dynamic";

export default async function HotelsPage({ searchParams }: { searchParams: Promise<{ ville?: string }> }) {
  const t = await getT();
  const { ville } = await searchParams;
  const city = (ville ?? "").slice(0, 60);
  const [hotels, cities] = await Promise.all([
    listHotels(city || undefined),
    q<{ city: string }>`SELECT DISTINCT city FROM hotels WHERE published ORDER BY city`,
  ]);
  const chip = (on: boolean) => cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm", on ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{t("Hôtels", "Hotels")}</h1>
            <p className="text-muted-foreground mt-1">{t("Choisissez un hôtel et envoyez votre demande : nous la confirmons avec l'hôtel. Vous payez sur place.", "Pick a hotel and send your request: we confirm it with the hotel. You pay on arrival.")}</p>
          </div>
          <Link href="/hotels/reservations" className="text-primary text-sm underline-offset-4 hover:underline">{t("Mes réservations", "My bookings")}</Link>
        </div>

        {cities.length > 1 && (
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4">
            <Link href="/hotels" className={chip(!city)}>{t("Toutes les villes", "All cities")}</Link>
            {cities.map((c) => (
              <Link key={c.city} href={`/hotels?ville=${encodeURIComponent(c.city)}`} className={chip(city.toLowerCase() === c.city.toLowerCase())}>{c.city}</Link>
            ))}
          </div>
        )}

        {hotels.length === 0 ? (
          <p className="text-muted-foreground mt-10">{t("Aucun hôtel disponible pour le moment.", "No hotels available yet.")}</p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {hotels.map((h) => (
              <Link key={h.id} href={`/hotels/${h.id}`} className="bg-card group overflow-hidden rounded-xl border">
                {h.photos[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.photos[0]} alt={h.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                ) : (
                  <div className="bg-muted text-muted-foreground flex aspect-[4/3] items-center justify-center text-sm">{t("Photo à venir", "Photo coming soon")}</div>
                )}
                <div className="p-4">
                  <div className="text-primary flex items-center gap-0.5" aria-label={t(`${h.stars} étoiles`, `${h.stars} stars`)}>
                    {Array.from({ length: h.stars }, (_, i) => <Star key={i} className="size-3.5 fill-current" />)}
                  </div>
                  <div className="mt-1 font-semibold">{h.name}</div>
                  <div className="text-muted-foreground mt-1 flex items-center gap-1 text-sm"><MapPin className="size-3.5" />{h.city}</div>
                  <div className="mt-2 text-sm font-medium">{h.from === null ? t("Tarif sur demande", "Rate on request") : t(`dès ${formatUsdCents(h.from)} / nuit`, `from ${formatUsdCents(h.from)} / night`)}</div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
