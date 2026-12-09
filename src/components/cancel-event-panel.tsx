"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function CancelEventPanel({ eventId, sold }: { eventId: string; sold: number }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    const msg = sold > 0
      ? `Annuler l'événement ? Les ${sold} billet(s) vendus seront annulés et tous les acheteurs remboursés. Cette action est définitive.`
      : "Annuler l'événement ? Il sera retiré de la vente. Cette action est définitive.";
    if (!window.confirm(msg)) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`/api/events/${eventId}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Annulation impossible");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Annulation impossible");
      setBusy(false);
    }
  }

  return (
    <div className="border-destructive/40 mt-4 space-y-3 rounded-xl border p-4">
      <h3 className="font-semibold">Annuler l&apos;événement</h3>
      <p className="text-muted-foreground text-sm">
        {sold > 0 ? "Les acheteurs sont remboursés automatiquement (commission comprise) et prévenus par e-mail. " : ""}
        Possible uniquement avant le début de l&apos;événement. Pour un simple changement de date ou de lieu, modifiez plutôt les informations ci-dessus.
      </p>
      <div className="space-y-2">
        <Label htmlFor="cancel-reason">Motif (affiché aux acheteurs)</Label>
        <textarea id="cancel-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} rows={2} className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm" />
      </div>
      {err && <p role="alert" className="text-destructive text-sm">{err}</p>}
      <Button type="button" variant="destructive" onClick={go} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Annuler l&apos;événement</Button>
    </div>
  );
}
