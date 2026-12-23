// Types partagés par l'espace compagnie (gestionnaire de départs).
export interface CommissionCfg { percentBps: number; fixedCents: number; capCents: number }
/** Même formule que le serveur : % du prix + fixe, plafonné, jamais plus que le prix. */
export function commissionOf(priceCents: number, c: CommissionCfg): number {
  if (priceCents <= 0) return 0;
  let v = Math.round((priceCents * c.percentBps) / 10_000) + c.fixedCents;
  if (c.capCents > 0) v = Math.min(v, c.capCents);
  return Math.min(priceCents, v);
}
export interface MyCompany { id: string; name: string; mode: "boat" | "bus" | "both" }
export interface CompanyTrip {
  id: string; companyId: string; company: string; mode: "boat" | "bus"; vessel: string; fromCity: string; toCity: string;
  departsAt: string; arrivesAt: string; status: "draft" | "published" | "cancelled"; sold: number; boarded: number; capacity: number; grossUsdCents: number; delayMinutes: number;
}
export interface CompanyPassenger {
  code: string; name: string; phone: string; idType: string; idNumber: string; emergencyName: string; emergencyPhone: string; className: string; status: string;
}
export interface CompanyTripDetail {
  trip: {
    id: string; company: string; companyId: string; mode: "boat" | "bus"; vessel: string; fromCity: string; fromPlace: string; toCity: string; toPlace: string;
    departsAt: string; arrivesAt: string; stops: number; notes: string; status: "draft" | "published" | "cancelled"; cancelReason: string | null;
    delayMinutes: number; delayNote: string | null;
  };
  classes: { id: string; name: string; priceUsdCents: number; quantity: number; sold: number; left: number }[];
  sales: { orders: number; grossUsdCents: number; commissionUsdCents: number; netUsdCents: number; refundedUsdCents: number; refundPendingUsdCents: number };
  passengers: CompanyPassenger[];
}
export interface Member { userId: string; name: string; email: string; role: "transport_company" | "boarding_agent" }

export interface CompanyBalance { id: string; name: string; net: number; available: number; paid: number; due: number; pending: number }
