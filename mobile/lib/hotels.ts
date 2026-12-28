// Types et helpers partagés par les écrans Hôtels (recherche, fiche, portefeuille).
import { dateLocale } from "./locale";
export interface HotelCard {
  id: string; name: string; city: string; address: string; stars: number; amenities: string[];
  photo: string | null; photos: number; fromUsdCents: number | null; rooms: number;
}
export interface HotelRoom { id: string; name: string; description: string; priceUsdCents: number; capacity: number }
export interface HotelDetail { id: string; name: string; city: string; address: string; description: string; stars: number; amenities: string[]; photos: string[] }
export interface HotelData { hotel: HotelDetail; rooms: HotelRoom[]; rate: number; maxNights: number }

export interface MyHotelBooking {
  id: string; reference: string; status: "pending" | "confirmed" | "declined" | "cancelled"; hotelId: string; hotel: string; city: string; address: string; photo: string | null;
  room: string | null; checkIn: string; checkOut: string; nights: number; guests: number; note: string; hotelNote: string; estimatedUsdCents: number; createdAt: string;
}

/** Équipements proposés comme filtres (les noms sont ceux stockés en base). */
export const FILTER_AMENITIES = ["Groupe électrogène", "Wi-Fi", "Petit-déjeuner", "Climatisation", "Parking", "Sécurité 24h/24"];

const ICONS: Record<string, string> = {
  "Wi-Fi": "wifi-outline", "Climatisation": "snow-outline", "Parking": "car-outline", "Piscine": "water-outline", "Petit-déjeuner": "cafe-outline",
  "Restaurant": "restaurant-outline", "Groupe électrogène": "flash-outline", "Navette aéroport": "airplane-outline", "Sécurité 24h/24": "shield-checkmark-outline", "Salle de conférence": "people-outline",
};
export const amenityIcon = (a: string) => (ICONS[a] ?? "checkmark-circle-outline") as "wifi-outline";

const d = (iso: string) => new Date(`${iso}T12:00:00`);
export const dayMonth = (iso: string) => d(iso).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" });
export const addDays = (iso: string, n: number) => { const x = d(iso); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
export const nightsBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 86_400_000);
