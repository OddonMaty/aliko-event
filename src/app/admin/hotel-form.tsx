import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AMENITIES, type HotelRow } from "@/lib/hotels";
import { getT } from "@/lib/i18n-server";
import { saveHotel } from "./hotel-actions";

/** Formulaire d'hôtel (création si `hotel` est absent, sinon modification). */
export async function HotelForm({ hotel }: { hotel?: HotelRow }) {
  const t = await getT();
  return (
    <form action={saveHotel} className="space-y-4">
      {hotel && <input type="hidden" name="hotelId" value={hotel.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="name">{t("Nom de l'hôtel", "Hotel name")}</Label><Input id="name" name="name" defaultValue={hotel?.name} required minLength={2} maxLength={120} /></div>
        <div className="space-y-2"><Label htmlFor="city">{t("Ville", "City")}</Label><Input id="city" name="city" defaultValue={hotel?.city} required minLength={2} maxLength={60} placeholder="Goma, Bukavu, Kinshasa…" /></div>
        <div className="space-y-2"><Label htmlFor="address">{t("Adresse", "Address")}</Label><Input id="address" name="address" defaultValue={hotel?.address} maxLength={200} /></div>
        <div className="space-y-2">
          <Label htmlFor="stars">{t("Étoiles", "Stars")}</Label>
          <select id="stars" name="stars" defaultValue={hotel?.stars ?? 3} className="bg-background h-11 w-full rounded-md border px-3 text-sm">
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ★</option>)}
          </select>
        </div>
        <div className="space-y-2"><Label htmlFor="phone">{t("Téléphone", "Phone")}</Label><Input id="phone" name="phone" defaultValue={hotel?.phone} maxLength={30} /></div>
        <div className="space-y-2"><Label htmlFor="whatsapp">WhatsApp</Label><Input id="whatsapp" name="whatsapp" defaultValue={hotel?.whatsapp} maxLength={30} placeholder="+243…" /></div>
        <div className="space-y-2 sm:col-span-2"><Label htmlFor="email">{t("E-mail de l'hôtel (interne, non affiché)", "Hotel e-mail (internal, not shown)")}</Label><Input id="email" name="email" type="email" defaultValue={hotel?.email} maxLength={120} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="description">{t("Description", "Description")}</Label><Textarea id="description" name="description" rows={4} defaultValue={hotel?.description} maxLength={3000} /></div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("Équipements", "Amenities")}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {AMENITIES.map((a) => (
            <label key={a} className="flex items-center gap-2 text-sm"><input type="checkbox" name="amenities" value={a} defaultChecked={hotel?.amenities.includes(a)} className="accent-primary size-4" />{a}</label>
          ))}
        </div>
      </fieldset>
      <Button type="submit">{hotel ? t("Enregistrer", "Save") : t("Créer l'hôtel", "Create hotel")}</Button>
    </form>
  );
}
