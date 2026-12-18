import { Zap } from "lucide-react";
import Link from "next/link";

import { getT } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";

/** Sceau « AE » : cachet doré (couleur primaire du thème) avec les lettres A et E découpées dedans. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn("size-9 shrink-0", className)}>
      <circle cx="50" cy="50" r="46" className="fill-primary" />
      <circle cx="50" cy="50" r="40" fill="none" strokeWidth="1.5" className="stroke-primary-foreground" />
      <g fill="none" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground">
        <path d="M21 72 L35 28 L49 72" />
        <path d="M27 58 H43" />
        <path d="M60 28 V72 M60 28 H79 M60 50 H75 M60 72 H79" />
      </g>
    </svg>
  );
}

/** Logo : éclair dans un carré vert + nom « Aliko Event » (identité du site vitrine v3). */
export async function Brand({ className }: { className?: string }) {
  const t = await getT();
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2", className)} aria-label={t("Aliko Event, accueil", "Aliko Event, home")}>
      <span className="bg-primary text-primary-foreground inline-flex size-8 items-center justify-center rounded-lg">
        <Zap className="size-[18px]" fill="currentColor" aria-hidden />
      </span>
      <span className="text-primary font-heading text-xl leading-none font-bold tracking-tight">Aliko Event</span>
    </Link>
  );
}
