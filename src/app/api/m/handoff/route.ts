import { issueToken, requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";
import { rateLimit } from "@/lib/security";

// Jeton à usage court : l'app l'utilise pour ouvrir une page du site (éditeur, achat) déjà connecté.
export const POST = handle(async () => {
  const u = await requireApiUser();
  await rateLimit(`handoff:${u.id}`, 60, 900);
  return json({ token: await issueToken(u.id, "handoff") });
});
