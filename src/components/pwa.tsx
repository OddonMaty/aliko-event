"use client";

import { Download, Share } from "lucide-react";
import { useEffect, useState } from "react";

import { useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Enregistre le service worker (installation de l'application, mode hors ligne, alertes). */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Bouton « Installer l'application » : Android et ordinateur (Chrome, Edge) proposent l'installation directe ;
 * sur iPhone / iPad, on explique le geste « Ajouter à l'écran d'accueil ». Caché si l'application est déjà installée.
 */
export function InstallApp({ className, variant = "ghost" }: { className?: string; variant?: "ghost" | "outline" | "default" }) {
  const t = useT();
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!evt && !ios)) return null;

  async function install() {
    if (evt) {
      await evt.prompt();
      await evt.userChoice.catch(() => null);
      setEvt(null);
    } else {
      setHelp((v) => !v);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button type="button" variant={variant} className="justify-start gap-2" onClick={install}>
        <Download className="size-4" /> {t("Installer l'application", "Install the app")}
      </Button>
      {help && (
        <p className="text-muted-foreground flex items-start gap-2 rounded-lg border p-3 text-sm">
          <Share className="mt-0.5 size-4 shrink-0" />
          <span>
            {t(
              "Touchez le bouton Partager de Safari, puis « Sur l'écran d'accueil ».",
              "Tap Safari's Share button, then “Add to Home Screen”.",
            )}
          </span>
        </p>
      )}
    </div>
  );
}
