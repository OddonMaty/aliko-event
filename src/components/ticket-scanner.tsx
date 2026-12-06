"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import jsQR from "jsqr";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Result = { kind: "ok" | "used" | "invalid"; text: string };

export function TicketScanner({ eventId }: { eventId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const busy = useRef(false);
  const last = useRef({ code: "", at: 0 });
  const [running, setRunning] = useState(false);
  const [camError, setCamError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [manual, setManual] = useState("");
  const [count, setCount] = useState(0);

  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRunning(false);
  }, []);
  useEffect(() => stop, [stop]);

  const submit = useCallback(async (code: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await fetch(`/api/events/${eventId}/scan`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setResult({ kind: "invalid", text: d.error ?? "Erreur" });
      else if (d.result === "ok") { setCount((n) => n + 1); setResult({ kind: "ok", text: `Entrée validée · ${d.type}${d.holder ? ` · ${d.holder}` : ""}` }); }
      else if (d.result === "used") setResult({ kind: "used", text: `Billet DÉJÀ UTILISÉ${d.holder ? ` (${d.holder})` : ""}` });
      else setResult({ kind: "invalid", text: d.message ?? "Billet invalide" });
      if (navigator.vibrate) navigator.vibrate(d.result === "ok" ? 80 : [120, 60, 120]);
    } finally { busy.current = false; }
  }, [eventId]);

  async function start() {
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
      setRunning(true);
      timer.current = window.setInterval(() => {
        const c = canvasRef.current; if (!c || video.videoWidth === 0) return;
        c.width = video.videoWidth; c.height = video.videoHeight;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(video, 0, 0);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const hit = jsQR(img.data, img.width, img.height);
        if (hit?.data && (hit.data !== last.current.code || Date.now() - last.current.at > 4000)) {
          last.current = { code: hit.data, at: Date.now() };
          void submit(hit.data);
        }
      }, 250);
    } catch {
      setCamError("Caméra indisponible. Autorisez l'accès à la caméra ou saisissez le code ci-dessous.");
    }
  }

  const tone = result?.kind === "ok" ? "bg-green-600 text-white" : result?.kind === "used" ? "bg-amber-500 text-black" : "bg-red-600 text-white";
  return (
    <div className="space-y-4">
      <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-xl">
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        <canvas ref={canvasRef} className="hidden" />
        {!running && <div className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm"><CameraOff className="mr-2 size-4" /> Caméra éteinte</div>}
      </div>
      <div className="flex gap-2">
        {running ? <Button variant="outline" onClick={stop}>Arrêter</Button> : <Button onClick={start}><Camera /> Scanner les billets</Button>}
        <span className="text-muted-foreground self-center text-sm">{count} entrée(s) validée(s) cette session</span>
      </div>
      {camError && <p className="text-destructive text-sm">{camError}</p>}
      {result && <div role="status" className={`rounded-xl p-4 text-center text-lg font-semibold ${tone}`}>{result.text}</div>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { void submit(manual.trim()); setManual(""); } }}>
        <Input placeholder="Code du billet (AT-…)" value={manual} onChange={(e) => setManual(e.target.value)} autoCapitalize="characters" />
        <Button type="submit" variant="outline">Valider</Button>
      </form>
    </div>
  );
}
