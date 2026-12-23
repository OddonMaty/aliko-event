// Types de l'espace hôtelier.
export interface ManagedHotel { id: string; name: string; city: string; published: boolean; pending: number }
export interface ManageRoom { id: string; name: string; description: string; priceUsdCents: number; capacity: number }
export interface ManageBooking {
  id: string; reference: string; status: "pending" | "confirmed" | "declined" | "cancelled"; guestName: string; phone: string; note: string; hotelNote: string;
  room: string | null; checkIn: string; checkOut: string; nights: number; guests: number; estimatedUsdCents: number; checkedInAt: string | null; createdAt: string;
}
export interface ManageData { hotel: ManagedHotel; rooms: ManageRoom[]; bookings: ManageBooking[] }
export interface Voucher {
  id: string; reference: string; status: string; guestName: string; phone: string; room: string | null; checkIn: string; checkOut: string; nights: number; guests: number;
  checkedInAt: string | null; verdict: "ok" | "already" | "not_confirmed" | "ended";
}
