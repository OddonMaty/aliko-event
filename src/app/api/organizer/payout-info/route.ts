import { z } from "zod";

import { requireApiUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, rateLimit } from "@/lib/security";

const schema = z.object({
  operator: z.enum(["airtel", "orange", "mpesa", "banque"]),
  phone: z.string().trim().min(6, "Numéro ou compte trop court").max(40),
  holderName: z.string().trim().min(2, "Nom du titulaire requis").max(80),
});

// Coordonnées où l'organisateur reçoit ses reversements.
export const PUT = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`payout-info:${user.id}`, 20, 3600);
  const b = schema.parse(await readJson(req));
  await q`INSERT INTO organizer_payout_info (user_id, operator, phone, holder_name) VALUES (${user.id}, ${b.operator}, ${b.phone}, ${b.holderName})
          ON CONFLICT (user_id) DO UPDATE SET operator = EXCLUDED.operator, phone = EXCLUDED.phone, holder_name = EXCLUDED.holder_name, updated_at = now()`;
  return json({ ok: true });
});
