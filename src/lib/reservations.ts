import { q } from "./db";

/** Durée de blocage d'une réservation non payée (minutes). */
export const RESERVATION_MINUTES = 15;

export type ReservationKind = "ticket" | "transport" | "hotel" | "pack";

/**
 * Crée une réservation en attente. Le montant doit déjà être calculé côté serveur :
 * on ne fait jamais confiance à un prix envoyé par l'application.
 */
export async function createReservation(input: {
  kind: ReservationKind;
  userId: string;
  refId?: string | null;
  amountUsdCents: number;
  details?: Record<string, unknown>;
  minutes?: number;
}): Promise<{ id: string; expiresAt: string }> {
  const rows = await q<{ id: string; expiresAt: string }>`
    INSERT INTO reservations (kind, user_id, ref_id, amount_usd_cents, details, expires_at)
    VALUES (${input.kind}, ${input.userId}, ${input.refId ?? null}, ${input.amountUsdCents},
            ${JSON.stringify(input.details ?? {})}::jsonb, now() + make_interval(mins => ${input.minutes ?? RESERVATION_MINUTES}))
    RETURNING id::text AS id, expires_at::text AS "expiresAt"`;
  return rows[0];
}

/** Passe en « expirée » toute réservation non payée dont le délai est dépassé ; renvoie leur nombre. */
export async function expireReservations(): Promise<number> {
  const rows = await q<{ id: string }>`
    UPDATE reservations SET status = 'expired'
    WHERE status = 'pending' AND expires_at < now()
    RETURNING id`;
  return rows.length;
}

/** Marque une réservation payée (appelé par le webhook de paiement) ; faux si elle avait déjà expiré ou été payée. */
export async function markReservationPaid(id: string): Promise<boolean> {
  const rows = await q<{ id: string }>`
    UPDATE reservations SET status = 'paid', paid_at = now()
    WHERE id = ${id} AND status = 'pending'
    RETURNING id`;
  return rows.length > 0;
}
