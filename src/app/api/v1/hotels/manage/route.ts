import { requireApiRole, hasRole } from "@/lib/roles";
import { managedHotels } from "@/lib/hotel-manage";
import { handle, json } from "@/lib/http";

// Mes hôtels (gestionnaire d'hôtel ou admin) avec le nombre de demandes à traiter.
export const GET = handle(async () => {
  const user = await requireApiRole("hotelier");
  return json({ hotels: await managedHotels(user.id, hasRole(user, "admin")) });
});
