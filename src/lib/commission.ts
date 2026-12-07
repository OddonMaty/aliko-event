// Commission d'Aliko Event sur chaque billet payant, retenue sur la part de l'organisateur.
// Formule progressive : un pourcentage du prix + un petit montant fixe, plafonnable. Modifiable dans l'administration.
export interface CommissionConfig {
  percentBps: number; // points de base : 400 = 4 %
  fixedCents: number; // montant fixe par billet, en cents USD
  capCents: number; // plafond par billet, en cents USD (0 = aucun)
}

export const DEFAULT_COMMISSION: CommissionConfig = { percentBps: 400, fixedCents: 30, capCents: 0 };

/** Commission (en cents USD) d'un billet : % du prix + fixe, plafonnée, jamais plus que le prix ; 0 si gratuit. */
export function ticketCommission(priceUsdCents: number, cfg: CommissionConfig = DEFAULT_COMMISSION): number {
  if (priceUsdCents <= 0) return 0;
  let c = Math.round((priceUsdCents * cfg.percentBps) / 10_000) + cfg.fixedCents;
  if (cfg.capCents > 0) c = Math.min(c, cfg.capCents);
  return Math.min(priceUsdCents, c);
}

const usd = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} $`;

/** Phrase lisible : « 4 % + 0,30 $ par billet payant ». */
export function commissionLabel(cfg: CommissionConfig): string {
  const pct = `${(cfg.percentBps / 100).toString().replace(".", ",")} %`;
  const parts = [cfg.percentBps > 0 ? pct : "", cfg.fixedCents > 0 ? usd(cfg.fixedCents) : ""].filter(Boolean);
  const base = parts.length ? parts.join(" + ") : "0 %";
  return `${base} par billet payant${cfg.capCents > 0 ? ` (maximum ${usd(cfg.capCents)})` : ""}`;
}
