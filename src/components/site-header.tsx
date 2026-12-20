import { cookies } from "next/headers";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { LangSwitch } from "@/components/lang-switch";
import { MobileNav } from "@/components/mobile-nav";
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
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
        <Brand />
        <nav className="hidden items-center gap-8 md:flex" aria-label={t("Navigation principale", "Main navigation")}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="text-muted-foreground hover:text-primary text-sm font-medium transition-colors">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 md:gap-4">
          {/* Ordinateur : langue et téléchargement dans l'en-tête. Téléphone : tout est dans le menu. */}
          <div className="hidden md:block"><LangSwitch /></div>
          <Link
            href="/telecharger"
            className="bg-primary text-primary-foreground hidden h-10 items-center rounded-xl px-5 text-sm font-medium shadow-sm transition active:scale-95 md:inline-flex"
          >
            {t("Télécharger l'app", "Download the app")}
          </Link>
          <MobileNav links={nav} openLabel={t("Ouvrir le menu", "Open the menu")} closeLabel={t("Fermer le menu", "Close the menu")}>
            <LangSwitch labelled />
            <Link href="/telecharger" className="bg-primary text-primary-foreground inline-flex h-12 items-center justify-center rounded-xl px-5 text-base font-semibold shadow-sm">
              {t("Télécharger l'app", "Download the app")}
            </Link>
          </MobileNav>
        </div>
      </div>
    </header>
  );
}
