"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { EVENT_KIND_LABELS } from "@/lib/event-format";
import { COMMISSION_PERCENT } from "@/lib/commission";

export interface EventFormValues {
  id?: string; title: string; description: string; kind: string; venue: string; city: string;
  startsAt: string; // valeur datetime-local
  coverUrl: string; status?: string;
  nominative: boolean; lockNominative?: boolean;
  types: { id?: string; name: string; price: string; quantity: string }[];
}

export const emptyEvent: EventFormValues = {
  title: "", description: "", coverUrl: "", kind: "concert", venue: "", city: "", startsAt: "", nominative: false,
  types: [{ name: "Standard", price: "10", quantity: "100" }],
};

/** Réduit l'affiche dans le navigateur (1600 px max, JPEG) avant l'envoi. */
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Image illisible"))), "image/jpeg", 0.85));
}

export function EventForm({ initial }: { initial: EventFormValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  // L'heure est reçue en ISO (UTC) : on la convertit en heure locale de l'appareil après affichage.
  useEffect(() => {
    if (!initial.startsAt) return;
    const d = new Date(initial.startsAt);
    const p = (n: number) => String(n).padStart(2, "0");
    setV((s) => ({ ...s, startsAt: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}` }));
  }, [initial.startsAt]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [upBusy, setUpBusy] = useState(false);

  async function onPoster(f: File | undefined) {
    if (!f) return;
    setError(""); setUpBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", new File([await compress(f)], "affiche.jpg", { type: "image/jpeg" }));
      fd.set("kind", "poster");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Envoi impossible");
      setV((s) => ({ ...s, coverUrl: d.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible");
    } finally { setUpBusy(false); }
  }

  const setType = (i: number, patch: Partial<EventFormValues["types"][number]>) =>
    setV((s) => ({ ...s, types: s.types.map((t, k) => (k === i ? { ...t, ...patch } : t)) }));

  async function save(status?: "published" | "draft") {
    setError(""); setSaved(false); setBusy(true);
    try {
      if (!v.coverUrl) throw new Error("Ajoutez l'affiche de l'événement (obligatoire)");
      if (!v.startsAt) throw new Error("Indiquez la date et l'heure");
      const body = {
        title: v.title, description: v.description, kind: v.kind, venue: v.venue, city: v.city,
        startsAt: new Date(v.startsAt).toISOString(), nominative: v.nominative, coverUrl: v.coverUrl,
        types: v.types.map((t) => ({ id: t.id, name: t.name, priceUsdCents: Math.round(Number(t.price.replace(",", ".")) * 100), quantity: Number(t.quantity) })),
        ...(status ? { status } : {}),
      };
      if (body.types.some((t) => !Number.isFinite(t.priceUsdCents) || !Number.isFinite(t.quantity))) throw new Error("Prix ou quantité invalide");
      const res = await fetch(v.id ? `/api/events/${v.id}` : "/api/events", { method: v.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Enregistrement impossible");
      if (!v.id) { router.push(`/organisateur/${data.id}?cree=1`); return; }
      setSaved(true); router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Enregistrement impossible");
    } finally { setBusy(false); }
  }

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="space-y-2">
        <Label>Affiche de l&apos;événement <span className="text-destructive">*</span></Label>
        <div className="flex items-center gap-4">
          <div className="bg-muted flex aspect-[3/4] w-28 items-center justify-center overflow-hidden rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {v.coverUrl ? <img src={v.coverUrl} alt="Affiche" className="size-full object-cover" /> : <ImagePlus className="text-muted-foreground size-6" />}
          </div>
          <div className="space-y-2 text-sm">
            <label className="border-input hover:bg-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3">
              {upBusy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {v.coverUrl ? "Changer l'affiche" : "Choisir l'affiche"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={upBusy} onChange={(e) => { void onPoster(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <p className="text-muted-foreground text-xs">Format portrait conseillé (JPEG, PNG ou WebP). Elle s&apos;affiche sur le site et dans l&apos;application.</p>
          </div>
        </div>
      </div>
      <div className="space-y-2"><Label htmlFor="title">Nom de l&apos;événement</Label><Input id="title" required minLength={3} maxLength={120} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="kind">Type</Label>
          <NativeSelect id="kind" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
            {Object.entries(EVENT_KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </NativeSelect></div>
        <div className="space-y-2"><Label htmlFor="date">Date et heure</Label><Input id="date" type="datetime-local" required value={v.startsAt} onChange={(e) => setV({ ...v, startsAt: e.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="venue">Lieu</Label><Input id="venue" maxLength={160} value={v.venue} onChange={(e) => setV({ ...v, venue: e.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="city">Ville</Label><Input id="city" maxLength={80} value={v.city} onChange={(e) => setV({ ...v, city: e.target.value })} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="desc">Description</Label><Textarea id="desc" rows={4} maxLength={3000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></div>

      <fieldset className="space-y-3">
        <legend className="mb-1 font-medium">Billets</legend>
        {v.types.map((t, i) => (
          <div key={i} className="grid grid-cols-[1fr_5.5rem_5.5rem_auto] items-end gap-2">
            <div className="space-y-1"><Label className="text-xs">Nom</Label><Input required maxLength={60} value={t.name} onChange={(e) => setType(i, { name: e.target.value })} /></div>
            <div className="space-y-1"><Label className="text-xs">Prix ($)</Label><Input required inputMode="decimal" value={t.price} onChange={(e) => setType(i, { price: e.target.value })} /></div>
            <div className="space-y-1"><Label className="text-xs">Places</Label><Input required inputMode="numeric" value={t.quantity} onChange={(e) => setType(i, { quantity: e.target.value })} /></div>
            <Button type="button" variant="ghost" size="icon" aria-label="Supprimer ce billet" disabled={v.types.length === 1} onClick={() => setV((s) => ({ ...s, types: s.types.filter((_, k) => k !== i) }))}><Trash2 /></Button>
          </div>
        ))}
        {v.types.length < 8 && <Button type="button" variant="outline" size="sm" onClick={() => setV((s) => ({ ...s, types: [...s.types, { name: "", price: "10", quantity: "50" }] }))}><Plus /> Ajouter un type de billet (VIP, couple…)</Button>}
        <p className="text-muted-foreground text-xs">Mettez 0 pour un billet gratuit. Aliko Event retient {COMMISSION_PERCENT} % par billet vendu, avec un minimum de 0,40 $ pour un billet de moins de 5 $ et de 0,70 $ à partir de 5 $.</p>
      </fieldset>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 size-4" checked={v.nominative} disabled={v.lockNominative} onChange={(e) => setV({ ...v, nominative: e.target.checked })} />
        <span><strong>Billets nominatifs</strong> — l&apos;acheteur donne le nom de chaque personne, affiché au contrôle d&apos;entrée.{v.lockNominative ? " (non modifiable : des billets sont déjà vendus)" : " Sinon, les billets sont au porteur."}</span>
      </label>

      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {saved && <p role="status" className="text-primary text-sm">Enregistré.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || upBusy}>{busy && <Loader2 className="animate-spin" />} {v.id ? "Enregistrer les modifications" : "Publier l'événement"}</Button>
        {v.id && v.status !== "published" && <Button type="button" variant="outline" disabled={busy} onClick={() => save("published")}>Mettre en vente</Button>}
        {v.id && v.status === "published" && <Button type="button" variant="outline" disabled={busy} onClick={() => save("draft")}>Retirer de la vente</Button>}
      </div>
      {!v.id && <p className="text-muted-foreground text-xs">L&apos;événement est mis en vente tout de suite : les visiteurs peuvent acheter leurs billets et reçoivent un QR code à présenter à l&apos;entrée.</p>}
    </form>
  );
}
