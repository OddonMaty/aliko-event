/** Commission d'Aliko Event sur chaque billet vendu, retenue sur la part de l'organisateur. */
export const COMMISSION_PERCENT = 6;
export const MIN_COMMISSION_CENTS = 70; // minimum par billet payant

/** Commission (en cents USD) d'un billet : 6 %, au moins 0,70 $, jamais plus que le prix du billet ; 0 si gratuit. */
export function ticketCommission(priceUsdCents: number): number {
  if (priceUsdCents <= 0) return 0;
  return Math.min(priceUsdCents, Math.max(MIN_COMMISSION_CENTS, Math.round((priceUsdCents * COMMISSION_PERCENT) / 100)));
}
