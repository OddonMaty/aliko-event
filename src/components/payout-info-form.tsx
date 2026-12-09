"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

export function PayoutInfoForm({ initial }: { initial: { operator: string; phone: string; holderName: string } }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/organizer/payout-info", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Enregistrement impossible");
      setMsg({ ok: true, text: "Coordonnées enregistrées." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Enregistrement impossible" });
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="op">Où recevoir l&apos;argent</Label>
          <NativeSelect id="op" value={v.operator} onChange={(e) => setV({ ...v, operator: e.target.value })}>
            <option value="airtel">Airtel Money</option><option value="orange">Orange Money</option><option value="mpesa">M-Pesa</option><option value="banque">Compte bancaire</option>
          </NativeSelect></div>
        <div className="space-y-2"><Label htmlFor="ph">{v.operator === "banque" ? "Numéro de compte" : "Numéro de téléphone"}</Label><Input id="ph" required value={v.phone} maxLength={40} onChange={(e) => setV({ ...v, phone: e.target.value })} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="hn">Nom du titulaire</Label><Input id="hn" required value={v.holderName} maxLength={80} onChange={(e) => setV({ ...v, holderName: e.target.value })} /></div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-primary text-sm" : "text-destructive text-sm"}>{msg.text}</p>}
      <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Enregistrer</Button>
    </form>
  );
}
