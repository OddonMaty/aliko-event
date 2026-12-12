"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";

export function AdminHotelPhotos({ hotelId, photos, max }: { hotelId: string; photos: string[]; max: number }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files).slice(0, max - photos.length)) {
        const fd = new FormData();
        fd.set("hotelId", hotelId);
        fd.set("file", file);
        const res = await fetch("/api/admin/hotel-photo", { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Upload failed"));
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Envoi impossible", "Upload failed"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(url: string) {
    if (!window.confirm(t("Retirer cette photo ?", "Remove this photo?"))) return;
    const res = await fetch(`/api/admin/hotel-photo?hotelId=${hotelId}&url=${encodeURIComponent(url)}`, { method: "DELETE" });
    if (!res.ok) { toast.error(t("Action impossible", "Action failed")); return; }
    router.refresh();
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((p) => (
          <div key={p} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" loading="lazy" />
            <button type="button" onClick={() => remove(p)} aria-label={t("Retirer la photo", "Remove photo")} className="bg-background/90 absolute top-1.5 right-1.5 inline-flex size-8 items-center justify-center rounded-full border"><Trash2 className="size-4" /></button>
          </div>
        ))}
      </div>
      {photos.length < max && (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
          <Button type="button" variant="outline" size="sm" className="mt-3" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="animate-spin" /> : <Upload className="size-4" />}{t(`Ajouter des photos (${photos.length}/${max})`, `Add photos (${photos.length}/${max})`)}
          </Button>
        </>
      )}
    </div>
  );
}
