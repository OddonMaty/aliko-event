import Link from "next/link";

import { getT } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";

/** Logo officiel Aliko Event (kit de logos) : version claire, ou version sombre quand le thème sombre est actif. */
export async function Brand({ className }: { className?: string }) {
  const t = await getT();
  return (
    <Link href="/" className={cn("inline-flex items-center", className)} aria-label={t("Aliko Event, accueil", "Aliko Event, home")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/aliko-event.png" alt="Aliko Event" width={720} height={334} className="h-10 w-auto dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/aliko-event-sombre.png" alt="" aria-hidden="true" width={720} height={334} className="hidden h-10 w-auto dark:block" />
    </Link>
  );
}
