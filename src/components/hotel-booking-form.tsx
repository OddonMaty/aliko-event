"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatUsdCents } from "@/lib/money";

interface Room { id: string; name: string; price: number; capacity: number }

export function HotelBookingForm({ hotelId, rooms, defaultName, signedIn, today }: { hotelId: string; rooms: Room[]; defaultName: string; signedIn: boolean; today: string }) {
  const t = useT();
  const router = useRouter();
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const room = rooms.find((r) => r.id === roomId);
  const nights = useMemo(() => (checkIn && checkOut ? Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000) : 0), [checkIn, checkOut]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!signedIn) { router.push(`/connexion?next=${encodeURIComponent(`/hotels/${hotelId}`)}`); return; }
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/hotels/${hotelId}/book`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: roomId || null, checkIn, checkOut, guests, guestName: name, phone, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Could not send"));
      setDone(data.reference);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Envoi impossible", "Could not send"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="bg-card rounded-xl border p-6 text-center">
        <CheckCircle2 className="text-primary mx-auto size-10" />
        <h3 className="mt-3 text-lg font-semibold">{t("Demande envoyée", "Request sent")}</h3>
        <p className="text-muted-foreground mt-1 text-sm">{t(`Référence ${done}. Nous confirmons avec l'hôtel et vous prévenons par e-mail. Aucun paiement n'est demandé maintenant.`, `Reference ${done}. We confirm with the hotel and email you. No payment is requested now.`)}</p>
        <Button className="mt-4" onClick={() => router.push("/hotels/reservations")}>{t("Voir mes réservations", "View my bookings")}</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="bg-card space-y-4 rounded-xl border p-5">
      <h3 className="text-lg font-semibold">{t("Demander une réservation", "Request a booking")}</h3>
      {rooms.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="room">{t("Chambre", "Room")}</Label>
          <select id="room" value={roomId} onChange={(e) => setRoomId(e.target.value)} className="bg-background h-11 w-full rounded-md border px-3 text-sm">
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name} — {formatUsdCents(r.price)} / {t("nuit", "night")}</option>)}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label htmlFor="in">{t("Arrivée", "Check-in")}</Label><Input id="in" type="date" min={today} value={checkIn} onChange={(e) => { setCheckIn(e.target.value); if (checkOut && e.target.value >= checkOut) setCheckOut(""); }} required /></div>
        <div className="space-y-2"><Label htmlFor="out">{t("Départ", "Check-out")}</Label><Input id="out" type="date" min={checkIn || today} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label htmlFor="g">{t("Personnes", "Guests")}</Label><Input id="g" type="number" min={1} max={room?.capacity ?? 20} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} required /></div>
        <div className="space-y-2"><Label htmlFor="ph">{t("Téléphone", "Phone")}</Label><Input id="ph" type="tel" inputMode="tel" placeholder="0990000000" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="nm">{t("Nom du voyageur", "Guest name")}</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></div>
      <div className="space-y-2"><Label htmlFor="nt">{t("Précisions (facultatif)", "Notes (optional)")}</Label><Textarea id="nt" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Heure d'arrivée, demande particulière…", "Arrival time, special request…")} /></div>
      {room && nights > 0 && (
        <p className="bg-accent/30 rounded-lg border p-3 text-sm">{t(`${nights} nuit(s) · estimation ${formatUsdCents(room.price * nights)}`, `${nights} night(s) · estimate ${formatUsdCents(room.price * nights)}`)} <span className="text-muted-foreground">{t("— à régler à l'hôtel, selon disponibilité.", "— payable at the hotel, subject to availability.")}</span></p>
      )}
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{signedIn ? t("Envoyer la demande", "Send request") : t("Se connecter pour réserver", "Sign in to book")}</Button>
    </form>
  );
}
