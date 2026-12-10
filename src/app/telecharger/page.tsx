import type { Metadata } from "next";
import { Download, Smartphone } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";

export const metadata: Metadata = { title: "Télécharger l'application" };

const APK_URL = "https://github.com/OddonMaty/aliko-event/releases/download/mobile-latest/aliko-event.apk";

export default async function DownloadApp() {
  const t = await getT();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-12">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">{t("L'application Aliko Event", "The Aliko Event app")}</h1>
          <p className="text-muted-foreground">{t("Gérez vos invitations et vos événements, scannez les billets à l'entrée et retrouvez vos billets, depuis votre téléphone.", "Manage your invitations and events, scan tickets at the door and find your tickets, from your phone.")}</p>
        </div>

        <section className="bg-card space-y-4 rounded-xl border p-5">
          <div className="flex items-center gap-2 font-semibold"><Smartphone className="size-5" /> Android</div>
          <a href={APK_URL} className="bg-primary text-primary-foreground inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium">
            <Download className="size-4" /> {t("Télécharger l'application (.apk)", "Download the app (.apk)")}
          </a>
          <ol className="text-muted-foreground list-decimal space-y-1.5 pl-5 text-sm">
            <li>{t("Ouvrez ce lien depuis votre téléphone Android et téléchargez le fichier.", "Open this link on your Android phone and download the file.")}</li>
            <li>{t("Ouvrez le fichier téléchargé. Si le téléphone le demande, autorisez l'installation depuis ce navigateur (« Sources inconnues »).", "Open the downloaded file. If asked, allow installation from this browser (“Unknown sources”).")}</li>
            <li>{t("Appuyez sur Installer, puis ouvrez Aliko Event et connectez-vous avec votre compte.", "Tap Install, then open Aliko Event and sign in with your account.")}</li>
            <li>{t("Pour mettre à jour : retéléchargez simplement le fichier et installez-le par-dessus.", "To update: just download the file again and install it over the current one.")}</li>
          </ol>
          <p className="text-muted-foreground text-xs">{t("Version de test : le téléphone peut afficher un avertissement de sécurité, c'est normal pour une application installée hors du Play Store.", "Test version: your phone may show a security warning, which is normal for an app installed outside the Play Store.")}</p>
        </section>

        <section className="bg-card space-y-2 rounded-xl border p-5">
          <div className="flex items-center gap-2 font-semibold"><Smartphone className="size-5" /> iPhone</div>
          <p className="text-muted-foreground text-sm">{t("La version iPhone arrive plus tard. En attendant, utilisez le site depuis Safari : choisissez « Partager » puis « Sur l'écran d'accueil » pour l'ajouter comme une application.", "The iPhone version is coming later. Meanwhile, use the website from Safari: tap “Share” then “Add to Home Screen” to install it like an app.")}</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
