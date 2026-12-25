import { z } from "zod";

import { deleteAccount } from "@/lib/account-delete";
import { requireApiUser } from "@/lib/auth";
import { handle, json, readJson } from "@/lib/http";
import { assertSameOrigin, rateLimit } from "@/lib/security";

// Suppression du compte par son propriétaire (mot de passe demandé). Voir lib/account-delete.ts pour ce qui est effacé ou conservé.
export const POST = handle(async (req) => {
  assertSameOrigin(req);
  const user = await requireApiUser();
  await rateLimit(`account-delete:${user.id}`, 5, 3600);
  const { password } = z.object({ password: z.string().min(1).max(200) }).parse(await readJson(req));
  await deleteAccount(user, password);
  return json({ ok: true });
});
