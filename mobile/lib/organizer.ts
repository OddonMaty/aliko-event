import type { Details } from "./event-kinds";
import { dateLocale } from "./locale";

// Types et libellés partagés par l'espace organisateur natif.
export const KINDS: { id: string; fr: string; en: string }[] = [
  { id: "concert", fr: "Concert", en: "Concert" },
  { id: "soiree", fr: "Soirée", en: "Party" },
  { id: "festival", fr: "Festival", en: "Festival" },
  { id: "conference", fr: "Conférence", en: "Conference" },
  { id: "formation", fr: "Formation / atelier", en: "Training / workshop" },
  { id: "humour", fr: "Humour et théâtre", en: "Comedy and theatre" },
  { id: "sport", fr: "Sport", en: "Sport" },
  { id: "autre", fr: "Autre", en: "Other" },
];

export const OPERATORS: { id: string; label: string }[] = [
  { id: "airtel", label: "Airtel Money" },
  { id: "orange", label: "Orange Money" },
  { id: "mpesa", label: "M-Pesa" },
  { id: "banque", label: "Compte bancaire" },
];

export interface OrgEvent {
  id: string; slug: string; title: string; status: string; startsAt: string; coverUrl: string | null; kind: string; cancelled: boolean;
  sold: number; used: number; gross: number; commission: number;
}

export interface OrgDetail {
  event: { id: string; slug: string; url: string; title: string; description: string; kind: string; venue: string; city: string; startsAt: string; coverUrl: string | null; nominative: boolean; status: string; details?: Details };
  types: { id: string; name: string; priceUsdCents: number; quantity: number; sold: number; held: number }[];
  stats: { sold: number; used: number; gross: number; commission: number; net: number };
  cancelled: { reason: string | null; refunded: number; refundedUsdCents: number } | null;
  lockNominative: boolean;
  canCancel: boolean;
  commission: string;
  buyers: { code: string; holder: string | null; type: string; status: string; buyer: string }[];
}

export interface Payouts {
  balance: { net: number; available: number; paid: number; due: number; pending: number };
  delayDays: number;
  info: { operator: string; phone: string; holderName: string } | null;
  history: { id: string; amount: number; operator: string | null; destination: string | null; reference: string | null; createdAt: string }[];
}

export const evDate = (iso: string) =>
  new Date(iso).toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "long", timeZone: "Africa/Lubumbashi" });
export const evDateTime = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lubumbashi" });
