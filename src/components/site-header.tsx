import { cookies } from "next/headers";
import { Menu } from "lucide-react";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { LangSwitch } from "@/components/lang-switch";
import { getT } from "@/lib/i18n-server";

/** En-tête du site vitrine (v3). Dans l'app mobile (WebView), l'app fournit sa propre navigation. */
export async function SiteHeader() {
  if ((await cookies()).get("aliko_app")) return null;
  const t = await getT();
  const nav = [
    { href: "/fonctionnalites", label: t("Fonctionnalités", "Features") },
    { href: "/partenaires", label: t("Partenaires", "Partners") },
    { href: "/#faq", label: t("FAQ", "FAQ") },
    { href: "/contact", label: t("Contact", "Contact") },
  ];
  return (
    <header className="bg-background/95 sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <Brand />
        <nav className="hidden items-center gap-8 md:flex" aria-label={t("Navigation principale", "Main navigation")}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="text-muted-foreground hover:text-primary text-sm font-medium transition-colors">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 md:gap-4">
          <LangSwitch />
          <details className="group relative md:hidden">
            <summary aria-label={t("Menu", "Menu")} className="hover:bg-accent flex size-10 cursor-pointer list-none items-center justify-center rounded-xl border [&::-webkit-details-marker]:hidden">
              <Menu className="size-5" aria-hidden />
            </summary>
            <div className="bg-popover absolute right-0 mt-2 w-56 rounded-2xl border p-2 shadow-lg">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="hover:bg-accent block rounded-lg px-3 py-2.5 text-sm font-medium">
                  {n.label}
                </Link>
              ))}
            </div>
          </details>
          <Link
            href="/telecharger"
            className="bg-primary text-primary-foreground inline-flex h-10 items-center rounded-xl px-4 text-sm font-medium shadow-sm transition active:scale-95 md:px-5"
          >
            {t("Télécharger l'app", "Download the app")}
          </Link>
        </div>
      </div>
    </header>
  );
}
