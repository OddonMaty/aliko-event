"use client";

import { useRef, useState } from "react";
import { Loader2, Music, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";

/** Musique d'ambiance de l'invitation (Premium) : un fichier MP3, M4A ou OGG de 8 Mo maximum. */
export function MusicUploader({ invitationId, music, onChange }: { invitationId: string; music: string; onChange: (url: string) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error(t("Fichier trop lourd (8 Mo maximum).", "File too large (8 MB maximum)."));
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("kind", "music");
      fd.set("invitationId", invitationId);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Upload failed"));
      onChange(data.url);
      toast.success(t("Musique ajoutée. Pensez à enregistrer.", "Music added. Remember to save."));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Envoi impossible", "Upload failed"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      {music ? (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="flex items-center gap-2 text-sm">
            <Music className="text-primary size-4" /> {t("Musique ajoutée", "Music added")}
          </div>
          <audio src={music} controls preload="none" className="w-full" />
          <Button type="button" variant="outline" size="sm" onClick={() => onChange("")}>
            <Trash2 className="size-4" /> {t("Retirer la musique", "Remove music")}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} {t("Choisir un fichier audio", "Choose an audio file")}
        </Button>
      )}
      <input ref={input} type="file" accept="audio/mpeg,audio/mp4,audio/ogg,.mp3,.m4a,.ogg" className="hidden" onChange={(e) => onFile(e.target.files)} />
      <p className="text-muted-foreground text-xs">
        {t(
          "MP3, M4A ou OGG, 8 Mo maximum. Utilisez une musique dont vous détenez les droits. Elle démarre quand l'invité touche l'écran.",
          "MP3, M4A or OGG, 8 MB maximum. Use music you hold the rights to. It starts when the guest taps the screen.",
        )}
      </p>
    </div>
  );
}
