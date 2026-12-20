import { cookies } from "next/headers";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { getT } from "@/lib/i18n-server";
import { legalLinks } from "@/lib/legal";

/** Pied de page du site vitrine (v3). */
export async function SiteFooter() {
  if ((await cookies()).get("aliko_app")) return null;
  const t = await getT();
  const links = [
    { href: "/fonctionnalites", label: t("Fonctionnalités", "Features") },
    { href: "/partenaires", label: t("Partenaires", "Partners") },
    { href: "/contact", label: t("Contact", "Contact") },
    ...legalLinks(t),
  ];
  return (
    <footer className="bg-secondary border-t">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-8 text-center md:flex-row md:text-left md:px-6">
        <div className="flex flex-col items-center gap-3 md:flex-row md:gap-6">
          <Brand />
          <span className="text-muted-foreground text-sm">© {new Date().getFullYear()} Aliko Event. {t("Tous droits réservés.", "All rights reserved.")}</span>
        </div>
        <nav aria-label={t("Informations légales", "Legal information")} className="text-muted-foreground grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:flex sm:flex-wrap sm:justify-center sm:gap-y-2">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-primary flex min-h-10 items-center justify-center transition-colors sm:min-h-0">
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="text-muted-foreground text-sm font-medium">
          {t("Conçu par", "Built by")}{" "}
          <a href="https://saotechagency.com" target="_blank" rel="noopener noreferrer" className="hover:text-primary underline-offset-4 hover:underline">
            Sao Tech Agency
          </a>
        </p>
      </div>
    </footer>
  );
}
