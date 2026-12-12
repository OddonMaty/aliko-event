import { cookies } from "next/headers";
import Link from "next/link";

import { Brand } from "@/components/brand";
import { MobileTabBar } from "@/components/mobile-nav";
import { LangSwitch } from "@/components/lang-switch";
import { InstallApp } from "@/components/pwa";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Bell } from "lucide-react";
import { unreadCount } from "@/lib/notify";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n-server";

export async function SiteHeader() {
  // Dans l'app mobile (WebView), l'app fournit sa propre navigation.
  if ((await cookies()).get("aliko_app")) return null;
  const t = await getT();
  const user = await getCurrentUser().catch(() => null);
  const unread = user ? await unreadCount(user.id) : 0;
  return (
    <>
    <header className="bg-background/85 sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 md:h-16 md:px-5">
        <Brand />
        <nav className="text-muted-foreground hidden items-center gap-7 text-sm md:flex" aria-label={t("Navigation principale", "Main navigation")}>
          <Link href="/modeles" className="hover:text-foreground transition-colors">{t("Modèles", "Templates")}</Link>
          <Link href="/evenements" className="hover:text-foreground transition-colors">{t("Événements", "Events")}</Link>
          <Link href="/hotels" className="hover:text-foreground transition-colors">{t("Hôtels", "Hotels")}</Link>
          <Link href="/#tarifs" className="hover:text-foreground transition-colors">{t("Tarifs", "Pricing")}</Link>
          <Link href="/#faq" className="hover:text-foreground transition-colors">{t("Questions fréquentes", "FAQ")}</Link>
        </nav>
        <div className="flex items-center gap-1.5">
          <div className="hidden items-center gap-1 md:flex">
            <InstallApp />
            <LangSwitch />
            <ThemeToggle />
          </div>
          {user && (
            <Link href="/notifications" aria-label={unread ? t(`Notifications, ${unread} nouvelle(s)`, `Notifications, ${unread} new`) : t("Notifications", "Notifications")} className="hover:bg-accent relative inline-flex size-11 items-center justify-center rounded-full md:size-9">
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </Link>
          )}
          {user ? (
            <div className="hidden md:block">
              <UserMenu name={user.name} email={user.email} isAdmin={user.role === "admin"} />
            </div>
          ) : (
            <>
              <div className="hidden items-center gap-1.5 md:flex">
                <Button asChild variant="ghost" size="sm">
                  <Link href="/connexion">{t("Se connecter", "Sign in")}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/inscription">{t("Créer un compte", "Create an account")}</Link>
                </Button>
              </div>
              <Button asChild size="sm" className="md:hidden">
                <Link href="/connexion">{t("Connexion", "Sign in")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
    {/* Hors du <header> : son flou d'arrière-plan piégerait un élément fixe. */}
    <MobileTabBar user={user ? { name: user.name, email: user.email, isAdmin: user.role === "admin" } : null} />
    </>
  );
}
