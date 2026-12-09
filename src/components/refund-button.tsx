"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export function RefundButton({ orderId, free }: { orderId: string; free: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go() {
    if (!window.confirm(free ? "Annuler ces billets ? Ils ne seront plus valables." : "Annuler ces billets et demander le remboursement ? Ils ne seront plus valables.")) return;
    setBusy(true); setErr(null);
    try {
      const res = await fetch(`/api/ticket-orders/${orderId}/refund`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Annulation impossible");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Annulation impossible");
      setBusy(false);
    }
  }

  return (
    <div className="mt-2">
      <Button type="button" variant="outline" size="sm" onClick={go} disabled={busy}>{busy && <Loader2 className="animate-spin" />} {free ? "Annuler ma commande" : "Annuler et me faire rembourser"}</Button>
      {err && <p role="alert" className="text-destructive mt-1 text-xs">{err}</p>}
    </div>
  );
}
