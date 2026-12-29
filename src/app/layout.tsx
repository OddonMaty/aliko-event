import { isSaspay, saspaySandbox } from "@/lib/saspay";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Cormorant_Garamond, Montserrat } from "next/font/google";

import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { CookieNotice } from "@/components/cookie-notice";
import { Toaster } from "@/components/ui/sonner";
import { LangProvider } from "@/components/lang-provider";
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
      default: en ? "Aliko Event — Invitations, events, hotels and trips" : sw ? "Aliko Event — Mialiko, matukio, hoteli na safari" : "Aliko Event — Invitations, événements, hôtels et trajets",
      template: "%s — Aliko Event",
    },
    description: sw
      ? "Akaunti moja ya mialiko yako, tiketi za matukio, hoteli na safari. Programu ya simu, malipo kwa Mobile Money, kwa Kifaransa, Kiingereza na Kiswahili."
      : en
      ? "One account for your invitations, event tickets, hotels and trips. Mobile app, Mobile Money payment, in French, English and Kiswahili."
      : "Un seul compte pour vos invitations, billets d'événements, hôtels et trajets. Application mobile, paiement par Mobile Money, en français, anglais et kiswahili.",
    openGraph: { type: "website", siteName: "Aliko Event", images: [{ url: "/brand/og.png", width: 1200, height: 648, alt: "Aliko Event" }], locale: en ? "en_US" : lang === "sw" ? "sw_KE" : "fr_FR" },
    icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-icon.png" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0a" },
    { media: "(prefers-color-scheme: light)", color: "#fcf9f5" },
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
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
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
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
