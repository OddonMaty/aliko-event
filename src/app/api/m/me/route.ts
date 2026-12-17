import { requireApiUser } from "@/lib/auth";
import { handle, json } from "@/lib/http";

export const GET = handle(async () => {
  const u = await requireApiUser();
  return json({ user: { id: u.id, email: u.email, name: u.name, lang: u.lang, roles: u.roles } });
});
