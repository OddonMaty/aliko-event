"use client";

import { useEffect, useRef, useState } from "react";
import { Music, VolumeX } from "lucide-react";

/** Musique d'ambiance : se lance dès le premier toucher de l'invité (les navigateurs interdisent le démarrage automatique). */
export function MusicPlayer({ src, accent, bg, autoStart, label }: { src: string; accent: string; bg: string; autoStart: boolean; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const userPaused = useRef(false);

  useEffect(() => {
    const a = audio.current;
    if (!a || !autoStart) return;
    const start = () => {
      if (userPaused.current) return;
      a.play().then(() => setPlaying(true)).catch(() => {});
    };
    a.play().then(() => setPlaying(true)).catch(() => {});
    window.addEventListener("pointerdown", start, { once: true });
    return () => window.removeEventListener("pointerdown", start);
  }, [autoStart]);

  function toggle() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      userPaused.current = false;
      a.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      userPaused.current = true;
      a.pause();
      setPlaying(false);
    }
  }

  return (
    <>
      <audio ref={audio} src={src} loop preload="none" />
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-pressed={playing}
        className={`${autoStart ? "fixed right-3 bottom-4 z-30" : "mx-auto my-3 flex"} flex size-10 items-center justify-center rounded-full border shadow-md`}
        style={{ background: bg, color: accent, borderColor: accent }}
      >
        {playing ? <Music className="size-5 animate-pulse" /> : <VolumeX className="size-5" />}
      </button>
    </>
  );
}
