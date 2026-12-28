// Types et helpers partagés par les écrans Voyages (recherche, réservation, portefeuille).
import { dateLocale } from "./locale";
export const CITIES = ["Kalemie", "Uvira", "Bukavu", "Goma"];
export const MAX_PASSENGERS = 6;

export const ID_TYPES: { id: string; fr: string; en: string }[] = [
  { id: "electeur", fr: "Carte d'électeur", en: "Voter card" },
  { id: "passeport", fr: "Passeport", en: "Passport" },
  { id: "permis", fr: "Permis de conduire", en: "Driving licence" },
  { id: "autre", fr: "Autre pièce officielle", en: "Other official ID" },
];

export interface TripClass { id: string; name: string; priceUsdCents: number; left: number; available?: boolean }
export interface Trip {
  id: string; company: string; mode: "boat" | "bus"; vessel: string;
  fromCity: string; fromPlace: string; toCity: string; toPlace: string;
  departsAt: string; arrivesAt: string; stops: number; notes: string; status: string; sellable: boolean; delayMinutes: number; delayNote: string | null;
  classes: TripClass[];
}
export interface TripData { trip: Trip; rate: number; maxPassengers: number; payment: "saspay" | "test" | "none" }

export interface MyTrip {
  code: string; passenger: string; status: string; orderId: string; orderStatus: string; className: string;
  mode: "boat" | "bus"; vessel: string; company: string; fromCity: string; fromPlace: string; toCity: string; toPlace: string;
  departsAt: string; arrivesAt: string; tripStatus: string; tripCancelled: boolean; delayMinutes: number; delayNote: string | null; canRefund: boolean;
}

const TZ = "Africa/Lubumbashi";
export const hhmm = (iso: string) => new Date(iso).toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const dayLong = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
export const dayShort = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short", timeZone: TZ });

/** Heure de départ réelle quand un retard est annoncé. */
export const hhmmPlus = (iso: string, minutes: number) => hhmm(new Date(Date.parse(iso) + minutes * 60_000).toISOString());
/** « 45 min » ou « 1 h 30 » */
export const delayLabel = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`);

/** « 14h 30m » */
export function duration(from: string, to: string): string {
  const m = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60000));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${String(r).padStart(2, "0")}m` : `${h}h`;
}

export const price = (cents: number) => { const v = cents / 100; return `$${Number.isInteger(v) ? `${v}.00` : v.toFixed(2)}`; };
/** Même arrondi que le serveur : CDF à la centaine supérieure. */
export const cdf = (usdCents: number, rate: number) => Math.ceil(((usdCents / 100) * rate) / 100) * 100;
export const fc = (n: number) => `${n.toLocaleString(dateLocale())} FC`;

export interface PassengerForm { fullName: string; phone: string; idType: string; idNumber: string; emergencyName: string; emergencyPhone: string }
export const emptyPassenger = (name = ""): PassengerForm => ({ fullName: name, phone: "", idType: "electeur", idNumber: "", emergencyName: "", emergencyPhone: "" });

/** Numéro saisi sans indicatif (« 990000000 ») → « +243990000000 ». */
export function withCountry(raw: string): string {
  const d = raw.replace(/[^0-9+]/g, "");
  if (d.startsWith("+")) return d;
  return `+243${d.replace(/^0+/, "")}`;
}
