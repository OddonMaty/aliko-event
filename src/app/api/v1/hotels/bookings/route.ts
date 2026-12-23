import { requireApiUser } from "@/lib/auth";
import { myHotelBookings } from "@/lib/hotel-booking";
import { handle, json } from "@/lib/http";

// Mes demandes de séjour (en attente, confirmées, refusées, annulées).
export const GET = handle(async () => {
  const user = await requireApiUser();
  return json({ bookings: await myHotelBookings(user.id) });
});
