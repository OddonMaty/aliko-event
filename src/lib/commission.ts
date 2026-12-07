/** Commission d'Aliko Event sur chaque billet vendu, retenue sur la part de l'organisateur. */
export const COMMISSION_PERCENT = 6;
export const MIN_COMMISSION_CENTS = 70; // minimum par billet de 5 $ et plus
export const MIN_COMMISSION_SMALL_CENTS = 40; // minimum par billet de moins de 5 $
export const SMALL_TICKET_CENTS = 500;

/** Commission (en cents USD) d'un billet : 6 %, avec un minimum (0,40 $ sous 5 $, 0,70 $ dès 5 $), jamais plus que le prix ; 0 si gratuit. */
export function ticketCommission(priceUsdCents: number): number {
  if (priceUsdCents <= 0) return 0;
  const min = priceUsdCents < SMALL_TICKET_CENTS ? MIN_COMMISSION_SMALL_CENTS : MIN_COMMISSION_CENTS;
  return Math.min(priceUsdCents, Math.max(min, Math.round((priceUsdCents * COMMISSION_PERCENT) / 100)));
}
