"use client";

import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useLang, useT } from "@/components/lang-provider";
import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/i18n";

const OPTIONS: { lang: Lang; short: string; label: string }[] = [
  { lang: "fr", short: "FR", label: "Français" },
  { lang: "en", short: "EN", label: "English" },
  { lang: "sw", short: "SW", label: "Kiswahili" },
];

/** Choix de la langue (français, anglais, kiswahili). Enregistre le choix (cookie, et compte si connecté) puis recharge la page. */
export function LangSwitch({ className, labelled = false }: { className?: string; labelled?: boolean }) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<Lang | null>(null);

  async function change(next: Lang) {
    if (next === lang) return;
    setBusy(next);
    try {
      await fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: next }) });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)} role="group" aria-label={t("Langue du site", "Site language")}>
      <Languages className="text-muted-foreground size-4" aria-hidden />
      <div className="bg-muted/50 inline-flex rounded-md border p-0.5">
        {OPTIONS.map((o) => (
          <button
            key={o.lang}
            type="button"
            onClick={() => change(o.lang)}
            disabled={busy !== null}
            aria-pressed={o.lang === lang}
            aria-label={o.label}
            title={o.label}
            className={cn(
              "rounded px-2 py-1 text-xs font-medium transition-colors",
              labelled && "px-3 py-1.5 text-sm",
              o.lang === lang ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {labelled ? o.label : o.short}
          </button>
        ))}
      </div>
    </div>
  );
}
