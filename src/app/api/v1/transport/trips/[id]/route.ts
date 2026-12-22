import { handle, json } from "@/lib/http";
import { usdCdfRate } from "@/lib/money";
import { isSaspay } from "@/lib/saspay";
import { HttpError } from "@/lib/security";
import { isTestPayments } from "@/lib/testmode";
import { findTrip, MAX_PASSENGERS, tripClasses, tripPayload } from "@/lib/transport";

// Détail d'un départ pour l'app : classes, places restantes, taux USD/CDF, moyen de paiement disponible.
export const GET = handle(async (_req, ctx) => {
  const { id } = (await ctx.params) as { id: string };
  const t = await findTrip(id);
  if (!t || t.status === "draft" || (t.is_demo && !isTestPayments())) throw new HttpError(404, "Départ introuvable");
  return json({
    trip: tripPayload(t, await tripClasses(t.id)),
    rate: usdCdfRate(),
    maxPassengers: MAX_PASSENGERS,
    payment: isSaspay() ? "saspay" : isTestPayments() ? "test" : "none",
  });
});
