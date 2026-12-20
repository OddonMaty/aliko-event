// Types de l'éditeur d'invitation (réponse de GET /api/v1/invitations/[id]/edit).
export interface Step { time: string; label: string }
export interface Content {
  eyebrow: string; title: string; subtitle: string; date: string; time: string; venueName: string; address: string; mapUrl: string;
  message: string; dressCode: string; contactPhone: string; program: Step[]; photos: string[];
  rsvpEnabled: boolean; rsvpDeadline: string; guestbookEnabled: boolean; showMap: boolean; drinksEnabled: boolean; drinks: string[];
  lang?: "fr" | "en" | "sw"; music: string;
}
export type TierId = "essentiel" | "standard" | "premium";
export interface TierEdit {
  id: TierId; label: string; blurb: string; maxPhotos: number; maxProgram: number; music: boolean; customSlug: boolean; brandingFree: boolean;
  features: string[]; prices: Record<string, { usd: number; cdf: number }>;
}
export interface EditData {
  invitation: {
    id: string; slug: string; url: string; status: string; templateId: string; templateName: string; category: string; categoryLabel: string;
    tier: TierId; guestLimit: number; eventDate: string | null; content: Content;
  };
  sampleTitles: string[];
  tiers: TierEdit[];
  guestLimits: number[];
  drinks: { presets: string[]; max: number };
  sections: { guestbook: boolean; map: boolean; drinks: boolean };
  rate: number;
  payment: "saspay" | "test" | "none";
}
export type TFn = (fr: string, en?: string) => string;

export const isSamplePhoto = (u: string) => u.startsWith("/samples/");
export const pad2 = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const toHm = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export const fromIso = (s: string): Date => { const [y, m, d] = s.split("-").map(Number); return y && m && d ? new Date(y, m - 1, d) : new Date(); };
export const fromHm = (s: string): Date => { const [h, m] = s.split(":").map(Number); const d = new Date(); d.setHours(Number.isFinite(h) ? h : 18, Number.isFinite(m) ? m : 0, 0, 0); return d; };
export const spaced = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
export const money = (p: { usd: number; cdf: number }, cur: "USD" | "CDF") =>
  cur === "USD" ? `$${Number.isInteger(p.usd / 100) ? p.usd / 100 : (p.usd / 100).toFixed(2)}` : `${spaced(p.cdf)} FC`;
