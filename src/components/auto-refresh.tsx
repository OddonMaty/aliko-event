"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Recharge la page (données serveur) toutes les quelques secondes tant que `active` est vrai. */
export function AutoRefresh({ active, everyMs = 4000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs, router]);
  return null;
}
