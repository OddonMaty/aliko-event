import { isSaspay, saspaySandbox } from "@/lib/saspay";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Cormorant_Garamond, Montserrat } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { CookieNotice } from "@/components/cookie-notice";
import { Toaster } from "@/components/ui/sonner";
import { LangProvider } from "@/components/lang-provider";
import { PwaRegister } from "@/components/pwa";
import { getLang } from "@/lib/i18n-server";
import { isTestPayments } from "@/lib/testmode";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", display: "swap" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const en = lang === "en";
  const sw = lang === "sw";
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    title: {
      default: en ? "Aliko Event — Elegant digital invitations" : sw ? "Aliko Event — Mialiko ya kidijitali yenye mvuto" : "Aliko Event — Invitations numériques élégantes",
      template: "%s — Aliko Event",
    },
    description: sw
      ? "Chagua muundo, binafsisha mwaliko wako wa kidijitali, pata kiungo chako na QR code. Arusi, siku ya kuzaliwa, baby shower, mikutano na mengine."
      : en
      ? "Pick a design, personalize your digital invitation, get your link and QR code. Weddings, birthdays, baby showers, conferences and more."
      : "Choisissez un design, personnalisez votre invitation numérique, recevez votre lien et votre QR code. Mariage, anniversaire, baby shower, conférence et plus.",
    openGraph: { type: "website", siteName: "Aliko Event", locale: en ? "en_US" : lang === "sw" ? "sw_KE" : "fr_FR" },
    icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-icon.png" },
    appleWebApp: { capable: true, title: "Aliko", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0a" },
    { media: "(prefers-color-scheme: light)", color: "#fbf8f1" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  const inApp = !!(await cookies()).get("aliko_app");
  return (
    <html
      lang={lang}
      data-app={inApp ? "1" : undefined}
      suppressHydrationWarning
      className={`${inter.variable} ${playfair.variable} ${cormorant.variable} ${montserrat.variable}`}
    >
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {isTestPayments() && (
            <div className="bg-primary text-primary-foreground px-4 py-1 text-center text-xs font-medium tracking-wide">
              {lang === "en" ? "TEST MODE · payments are simulated, no real money" : lang === "sw" ? "HALI YA MAJARIBIO · malipo ni ya kuigiza, hakuna pesa halisi" : "MODE TEST · les paiements sont simulés, aucun argent réel"}
            </div>
          )}
          {isSaspay() && saspaySandbox() && (
            <div className="bg-primary text-primary-foreground px-4 py-1 text-center text-xs font-medium tracking-wide">
              {lang === "en" ? "SANDBOX · test payments via SaaSpay, no real money" : lang === "sw" ? "SANDBOX · malipo ya majaribio kupitia SaaSpay, hakuna pesa halisi" : "SANDBOX · paiements de test via SaaSpay, aucun argent réel"}
            </div>
          )}
          <LangProvider lang={lang}>
            {children}
            <CookieNotice />
          </LangProvider>
          <PwaRegister />
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
