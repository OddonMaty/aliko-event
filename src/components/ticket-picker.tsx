"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatUsdCents } from "@/lib/money";

interface Type { id: string; name: string; priceUsdCents: number; left: number }

export function TicketPicker({ eventId, slug, types, nominative, loggedIn }: { eventId: string; slug: string; types: Type[]; nominative: boolean; loggedIn: boolean }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [holders, setHolders] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const count = Object.values(qty).reduce((a, b) => a + b, 0);
  const total = types.reduce((s, t) => s + t.priceUsdCents * (qty[t.id] ?? 0), 0);
  const set = (id: string, v: number, max: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(v, max, 10)) }));

  async function buy() {
    setError("");
    setBusy(true);
    try {
      const items = Object.entries(qty).filter(([, n]) => n > 0).map(([typeId, n]) => ({ typeId, qty: n }));
      const res = await fetch(`/api/events/${eventId}/buy`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, holders: holders.slice(0, count) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Achat impossible");
      if (data.redirectUrl) { window.location.href = data.redirectUrl; return; }
      router.push(data.free ? "/billets" : `/billets/paiement?order=${data.orderId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Achat impossible");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-xl border">
        {types.map((t) => (
          <li key={t.id} className="flex items-center gap-3 p-4">
            <div className="flex-1">
              <div className="font-medium">{t.name}</div>
              <div className="text-muted-foreground text-sm">{t.priceUsdCents === 0 ? "Gratuit" : formatUsdCents(t.priceUsdCents)}{t.left <= 10 && t.left > 0 ? ` · plus que ${t.left}` : ""}</div>
            </div>
            {t.left === 0 ? (
              <span className="text-destructive text-sm">Épuisé</span>
            ) : (
              <div className="flex items-center gap-2">
                <Button type="button" size="icon" variant="outline" aria-label="Retirer un billet" onClick={() => set(t.id, (qty[t.id] ?? 0) - 1, t.left)}><Minus /></Button>
                <span className="w-6 text-center tabular-nums">{qty[t.id] ?? 0}</span>
                <Button type="button" size="icon" variant="outline" aria-label="Ajouter un billet" onClick={() => set(t.id, (qty[t.id] ?? 0) + 1, t.left)}><Plus /></Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {nominative && count > 0 && (
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Billets nominatifs : indiquez le nom de chaque personne. Une pièce d&apos;identité pourra être demandée à l&apos;entrée.</p>
          {Array.from({ length: count }, (_, i) => (
            <Input key={i} placeholder={`Nom du billet ${i + 1}`} value={holders[i] ?? ""} maxLength={80}
              onChange={(e) => setHolders((h) => { const n = [...h]; n[i] = e.target.value; return n; })} />
          ))}
        </div>
      )}

      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {loggedIn ? (
        <Button size="lg" className="w-full" disabled={busy || count === 0} onClick={buy}>
          {busy && <Loader2 className="animate-spin" />} {count === 0 ? "Choisissez vos billets" : total === 0 ? `Obtenir ${count} billet(s)` : `Payer ${formatUsdCents(total)} · ${count} billet(s)`}
        </Button>
      ) : (
        <Button size="lg" className="w-full" onClick={() => router.push(`/connexion?next=${encodeURIComponent(`/evenements/${slug}`)}`)}>Se connecter pour acheter</Button>
      )}
    </div>
  );
}
