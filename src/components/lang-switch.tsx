"use client";

import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useLang, useT } from "@/components/lang-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Bascule français / anglais. Enregistre le choix (cookie, et compte si connecté) puis recharge la page. */
export function LangSwitch({ className, labelled = false }: { className?: string; labelled?: boolean }) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const next = lang === "fr" ? "en" : "fr";

  async function change() {
    setBusy(true);
    try {
      await fetch("/api/lang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: next }) });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      className={cn("gap-1.5 px-2.5", className)}
      onClick={change}
      disabled={busy}
      aria-label={t("Passer le site en anglais", "Switch the site to French")}
    >
      <Languages className="size-4" />
      <span className="text-sm font-medium">{labelled ? (lang === "fr" ? "English" : "Français") : lang === "fr" ? "EN" : "FR"}</span>
    </Button>
  );
}
