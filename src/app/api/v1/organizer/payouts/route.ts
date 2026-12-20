import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { organizerBalance, payoutDelayDays } from "@/lib/payouts";

// Soldes, coordonnées de versement et historique de l'organisateur connecté.
export const GET = handle(async () => {
  const user = await requireApiUser();
  const [bal, delay, info, history] = await Promise.all([
    organizerBalance(user.id),
    payoutDelayDays(),
    q<{ operator: string; phone: string; holder_name: string }>`SELECT operator, phone, holder_name FROM organizer_payout_info WHERE user_id = ${user.id}`,
    q<{ id: string; amount: number; operator: string | null; destination: string | null; reference: string | null; createdAt: string }>`
      SELECT id::text AS id, amount_usd_cents AS amount, operator, destination, reference, created_at::text AS "createdAt"
      FROM payouts WHERE organizer_id = ${user.id} ORDER BY created_at DESC LIMIT 50`,
  ]);
  const i = info[0];
  return json({
    balance: bal,
    delayDays: delay,
    info: i ? { operator: i.operator, phone: i.phone, holderName: i.holder_name } : null,
    history,
  });
});
