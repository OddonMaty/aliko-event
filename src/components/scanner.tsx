"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Check, Loader2, TriangleAlert, Undo2 } from "lucide-react";
import jsQR from "jsqr";
import { toast } from "sonner";

import { useLang, useT } from "@/components/lang-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { localeOf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface ScanGuest {
  id: string;
  name: string;
  checkedIn: boolean;
  /** Nombre de personnes annoncé à la réponse (null si pas de réponse ou absent). */
  party: number | null;
}

type Result =
  | { kind: "ok"; name: string; party: number | null }
  | { kind: "already"; name: string; at: string; party: number | null }
  | { kind: "error"; message: string };

export function Scanner({ invitationId, initialGuests }: { invitationId: string; initialGuests: ScanGuest[] }) {
  const t = useT();
  const lang = useLang();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const [running, setRunning] = useState(false);
  const [camError, setCamError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [guests, setGuests] = useState(initialGuests);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void wakeRef.current?.release().catch(() => undefined);
    wakeRef.current = null;
    setRunning(false);
  }, []);

  useEffect(() => stop, [stop]);

  const submit = useCallback(
    async (code: string) => {
      busyRef.current = true;
      try {
        const res = await fetch(`/api/invitations/${invitationId}/checkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setResult({ kind: "error", message: data.error ?? t("Scan impossible", "Scan failed") });
          navigator.vibrate?.([120, 60, 120]);
          return;
        }
        if (data.status === "ok") {
          setResult({ kind: "ok", name: data.name, party: data.party ?? null });
          setGuests((g) => g.map((x) => (x.id === data.guestId ? { ...x, checkedIn: true } : x)));
          navigator.vibrate?.(80);
        } else {
          setResult({ kind: "already", name: data.name, at: data.at, party: data.party ?? null });
          navigator.vibrate?.([120, 60, 120]);
        }
      } catch {
        setResult({ kind: "error", message: t("Connexion impossible. Vérifiez le réseau.", "Connection failed. Check your network.") });
      } finally {
        busyRef.current = false;
      }
    },
    [invitationId, t],
  );

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || busyRef.current || video.readyState < 2 || !video.videoWidth) return;
    const scale = Math.min(1, 640 / video.videoWidth);
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
    if (!code?.data) return;
    const now = Date.now();
    // Évite de re-scanner le même pass en boucle tant qu'il est devant la caméra.
    if (code.data === lastRef.current.code && now - lastRef.current.at < 4000) return;
    lastRef.current = { code: code.data, at: now };
    void submit(code.data);
  }, [submit]);

  async function start() {
    setCamError("");
    setResult(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error(t("Caméra non disponible sur ce navigateur (ouvrez la page en HTTPS).", "Camera not available in this browser (open the page over HTTPS)."));
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setRunning(true);
      timerRef.current = window.setInterval(tick, 150);
      // Garde l'écran allumé pendant le contrôle des entrées (si le navigateur le permet).
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
        wakeRef.current = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        wakeRef.current = null;
      }
    } catch (e) {
      stop();
      const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
      setCamError(denied ? t("Accès à la caméra refusé. Autorisez-la dans les réglages du navigateur, puis réessayez.", "Camera access denied. Allow it in your browser settings, then try again.") : e instanceof Error ? e.message : t("Caméra indisponible", "Camera unavailable"));
    }
  }

  async function toggle(g: ScanGuest) {
    setPending(g.id);
    try {
      const res = await fetch(`/api/invitations/${invitationId}/checkin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId: g.id, checkedIn: !g.checkedIn }),
      });
      if (!res.ok) throw new Error(t("Action impossible", "Action failed"));
      setGuests((list) => list.map((x) => (x.id === g.id ? { ...x, checkedIn: !g.checkedIn } : x)));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Action impossible", "Action failed"));
    } finally {
      setPending(null);
    }
  }

  const entered = guests.filter((g) => g.checkedIn).length;
  const people = guests.filter((g) => g.checkedIn).reduce((n, g) => n + (g.party ?? 1), 0);
  const shown = guests.filter((g) => g.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("Scanner un pass", "Scan a pass")}</CardTitle>
          <CardDescription>
            {entered} / {guests.length} {t("invités entrés, soit", "guests checked in, i.e.")} {people} {t("personne(s). Présentez le QR code du pass devant la caméra.", "person(s). Hold the pass QR code in front of the camera.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={cn("bg-muted relative aspect-[3/4] w-full overflow-hidden rounded-2xl sm:aspect-[4/3]", !running && "hidden")}>
            <video ref={videoRef} playsInline muted className="size-full object-cover" />
            <div className="pointer-events-none absolute inset-[16%] rounded-3xl border-[3px] border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)]" aria-hidden />
          </div>
          <canvas ref={canvasRef} className="hidden" />

          {result && (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "flex items-start gap-3 rounded-2xl border-2 p-4 text-base",
                result.kind === "ok" && "border-success/60 bg-success/10",
                result.kind === "already" && "border-primary/60 bg-primary/10",
                result.kind === "error" && "border-destructive/60 bg-destructive/10",
              )}
            >
              {result.kind === "ok" ? (
                <Check className="text-success mt-0.5 size-5 shrink-0" />
              ) : (
                <TriangleAlert className={cn("mt-0.5 size-5 shrink-0", result.kind === "error" ? "text-destructive" : "text-primary")} />
              )}
              <div>
                {result.kind === "ok" && (
                  <>
                    <p className="text-lg font-semibold">{t("Entrée validée", "Entry confirmed")}: {result.name}</p>
                    {result.party && result.party > 1 && <p className="text-muted-foreground text-sm">{result.party} {t("personnes annoncées", "people announced")}</p>}
                  </>
                )}
                {result.kind === "already" && (
                  <>
                    <p className="text-lg font-semibold">{t("Déjà entré(e)", "Already checked in")}: {result.name}</p>
                    <p className="text-muted-foreground text-sm">
                      {t("Pass déjà scanné à", "Pass already scanned at")} {new Date(result.at).toLocaleTimeString(localeOf(lang), { hour: "2-digit", minute: "2-digit" })}.
                    </p>
                  </>
                )}
                {result.kind === "error" && <p className="font-medium">{result.message}</p>}
              </div>
            </div>
          )}

          {running ? (
            <Button type="button" variant="outline" size="lg" className="w-full" onClick={stop}>
              <CameraOff /> {t("Arrêter la caméra", "Stop camera")}
            </Button>
          ) : (
            <Button type="button" size="lg" className="w-full" onClick={start}>
              <Camera /> {t("Démarrer la caméra", "Start camera")}
            </Button>
          )}
          {camError && (
            <p role="alert" className="text-destructive text-sm">
              {camError}
            </p>
          )}

        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Liste des invités", "Guest list")}</CardTitle>
          <CardDescription>{t("Si un QR code ne passe pas, cherchez l'invité et marquez son entrée à la main.", "If a QR code won't scan, find the guest and mark them as checked in manually.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Rechercher un nom", "Search by name")} aria-label={t("Rechercher un invité", "Search for a guest")} />
          {guests.length === 0 ? (
            <p className="text-muted-foreground py-4 text-center text-sm">{t("Aucun invité. Ajoutez-les dans l'onglet « Invités ».", "No guests. Add them in the “Guests” tab.")}</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {shown.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">{g.name}</span>
                    {g.party && g.party > 1 && <span className="text-muted-foreground text-xs">({g.party} {t("pers.", "ppl")})</span>}
                    {g.checkedIn && <Badge variant="success">{t("Entré(e)", "Checked in")}</Badge>}
                  </div>
                  <Button type="button" size="sm" variant={g.checkedIn ? "ghost" : "outline"} onClick={() => toggle(g)} disabled={pending === g.id}>
                    {pending === g.id ? <Loader2 className="animate-spin" /> : g.checkedIn ? <Undo2 /> : <Check />}
                    {g.checkedIn ? t("Annuler", "Undo") : t("Marquer entré", "Mark as checked in")}
                  </Button>
                </li>
              ))}
              {shown.length === 0 && <li className="text-muted-foreground p-4 text-center text-sm">{t("Aucun résultat.", "No results.")}</li>}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
