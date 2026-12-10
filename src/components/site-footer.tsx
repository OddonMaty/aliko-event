import { cookies } from "next/headers";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { Separator } from "@/components/ui/separator";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";
import { legalLinks } from "@/lib/legal";

export async function SiteFooter() {
  if ((await cookies()).get("aliko_app")) return null;
  const t = await getT();
  const user = await getCurrentUser();
  return (
    <footer className="mt-8 md:mt-12">
      <Separator />
      <div className="mx-auto hidden max-w-6xl gap-10 px-5 py-14 md:grid md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Brand />
          <p className="text-muted-foreground max-w-xs text-sm leading-relaxed">
            {t("Des invitations numériques pour vos mariages, anniversaires, baptêmes, conférences et réunions.", "Digital invitations for your weddings, birthdays, christenings, conferences and meetings.")}
          </p>
        </div>
        <nav className="flex flex-col gap-3 text-sm" aria-label={t("Explorer", "Explore")}>
          <span className="font-serif text-lg">{t("Explorer", "Explore")}</span>
          <Link href="/modeles" className="text-muted-foreground hover:text-foreground">{t("Modèles", "Templates")}</Link>
          <Link href="/evenements" className="text-muted-foreground hover:text-foreground">{t("Événements", "Events")}</Link>
          <Link href="/#tarifs" className="text-muted-foreground hover:text-foreground">{t("Tarifs", "Pricing")}</Link>
          <Link href="/telecharger" className="text-muted-foreground hover:text-foreground">{t("Application mobile", "Mobile app")}</Link>
          <Link href="/#faq" className="text-muted-foreground hover:text-foreground">{t("Questions fréquentes", "FAQ")}</Link>
        </nav>
        <nav className="flex flex-col gap-3 text-sm" aria-label={t("Compte", "Account")}>
          <span className="font-serif text-lg">{t("Mon compte", "My account")}</span>
          {user ? (
            <>
              <Link href="/tableau-de-bord" className="text-muted-foreground hover:text-foreground">{t("Mes invitations", "My invitations")}</Link>
              <Link href="/billets" className="text-muted-foreground hover:text-foreground">{t("Mes billets", "My tickets")}</Link>
              <Link href="/organisateur" className="text-muted-foreground hover:text-foreground">{t("Espace organisateur", "Organizer area")}</Link>
            </>
          ) : (
            <>
              <Link href="/connexion" className="text-muted-foreground hover:text-foreground">{t("Se connecter", "Sign in")}</Link>
              <Link href="/inscription" className="text-muted-foreground hover:text-foreground">{t("Créer un compte", "Create an account")}</Link>
            </>
          )}
        </nav>
      </div>
      <Separator className="hidden md:block" />
      <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-4 text-xs md:flex-row md:py-5">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center">
          <span>© {new Date().getFullYear()} Aliko Event. {t("Tous droits réservés.", "All rights reserved.")}</span>
          <span>
            {t("Build by", "Built by")}{" "}
            <a href="https://saotechagency.com" target="_blank" rel="noopener noreferrer" className="text-foreground underline-offset-4 hover:underline">
              Sao Tech Agency
            </a>
          </span>
        </p>
        <nav aria-label={t("Informations légales", "Legal information")} className="hidden flex-wrap justify-center gap-x-5 gap-y-1 md:flex">
          {legalLinks(t).map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
