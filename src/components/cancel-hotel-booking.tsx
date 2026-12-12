"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";

export function CancelHotelBooking({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function cancel() {
    if (!window.confirm(t("Annuler cette réservation ?", "Cancel this booking?"))) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/hotel-bookings/${id}/cancel`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? t("Action impossible", "Action failed")); setBusy(false); return; }
    router.refresh();
  }
  return (
    <div>
      <Button variant="outline" size="sm" onClick={cancel} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{t("Annuler", "Cancel")}</Button>
      {error && <p role="alert" className="text-destructive mt-1 text-xs">{error}</p>}
    </div>
  );
}
