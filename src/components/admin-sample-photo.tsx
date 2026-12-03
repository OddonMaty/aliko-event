"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";

/** Carte d'un thème : aperçu de la photo d'exemple, remplacement et retour à la photo par défaut. */
export function SamplePhotoCard({ theme, label, src, custom }: { theme: string; label: string; src: string; custom: boolean }) {
  const t = useT();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"up" | "reset" | null>(null);

  async function upload(file: File) {
    setBusy("up");
    try {
      const fd = new FormData();
      fd.set("theme", theme);
      fd.set("file", file);
      const res = await fetch("/api/admin/sample-photo", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Upload failed"));
      toast.success(t(`Photo « ${label} » remplacée`, `Photo "${label}" replaced`));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Envoi impossible", "Upload failed"));
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  }

  async function reset() {
    if (!window.confirm(t(`Revenir à la photo par défaut pour « ${label} » ?`, `Revert to the default photo for "${label}"?`))) return;
    setBusy("reset");
    try {
      const res = await fetch(`/api/admin/sample-photo?theme=${encodeURIComponent(theme)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(t("Action impossible", "Action failed"));
      toast.success(t("Photo par défaut rétablie", "Default photo restored"));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Action impossible", "Action failed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="bg-card overflow-hidden rounded-xl border">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={t(`Photo d'exemple : ${label}`, `Sample photo: ${label}`)} className="aspect-[4/3] w-full object-cover" loading="lazy" />
      <div className="space-y-2 p-3">
        <p className="text-sm font-medium">{label} <span className="text-muted-foreground font-normal">· {custom ? t("votre photo", "your photo") : t("photo par défaut", "default photo")}</span></p>
        <div className="flex gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
          <Button type="button" size="sm" className="flex-1" disabled={busy !== null} onClick={() => input.current?.click()}>
            {busy === "up" ? <Loader2 className="animate-spin" /> : <Upload />} {t("Remplacer", "Replace")}
          </Button>
          {custom && (
            <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={reset} aria-label={t(`Rétablir la photo par défaut de ${label}`, `Restore the default photo for ${label}`)}>
              {busy === "reset" ? <Loader2 className="animate-spin" /> : <RotateCcw />}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}
