import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, BedDouble, Banknote, Download, Globe, PartyPopper, QrCode, Smartphone, Ship, Ticket, WifiOff, Zap,
} from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Aliko Event — Invitations, événements, hôtels et trajets", "Aliko Event — Invitations, events, hotels and trips"),
    description: t(
      "Un seul compte pour vos invitations, vos billets d'événements, vos hôtels et vos trajets. Application mobile, paiement par Mobile Money, en français, anglais et kiswahili.",
      "One account for your invitations, event tickets, hotels and trips. Mobile app, Mobile Money payment, in French, English and Kiswahili.",
    ),
  };
}

/** Lac au coucher du soleil : illustration vectorielle (pas de photo tierce). */
function LakeScene() {
  return (
    <svg viewBox="0 0 640 400" role="img" aria-label="Lac au coucher du soleil" className="size-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b3a3a" />
          <stop offset="0.45" stopColor="#d98a4c" />
          <stop offset="0.7" stopColor="#f2b867" />
        </linearGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c98a55" />
          <stop offset="1" stopColor="#3b2a2a" />
        </linearGradient>
      </defs>
      <rect width="640" height="400" fill="url(#sky)" />
      <circle cx="430" cy="215" r="46" fill="#ffe2a6" opacity="0.95" />
      <circle cx="430" cy="215" r="80" fill="#ffd08a" opacity="0.25" />
      <path d="M0 250 L90 215 L170 240 L260 205 L360 245 L460 220 L560 240 L640 215 V270 H0Z" fill="#4a3434" />
      <rect y="262" width="640" height="138" fill="url(#water)" />
      <rect x="380" y="270" width="100" height="5" rx="2.5" fill="#ffe2a6" opacity="0.55" />
      <rect x="395" y="284" width="70" height="4" rx="2" fill="#ffe2a6" opacity="0.4" />
      <rect x="410" y="296" width="40" height="3" rx="1.5" fill="#ffe2a6" opacity="0.3" />
      <g fill="#1f1616">
        <path d="M120 300 Q150 316 205 300 L195 308 Q155 322 125 308Z" />
        <path d="M160 300 V268 L180 300Z" opacity="0.9" />
        <path d="M300 330 Q335 348 400 330 L388 340 Q340 354 305 340Z" />
        <path d="M345 330 V292 L368 330Z" opacity="0.9" />
        <path d="M500 288 Q522 298 560 288 L553 294 Q525 303 504 294Z" />
      </g>
    </svg>
  );
}

export default async function HomePage() {
  const t = await getT();

  const services: { icon: typeof QrCode; title: string; text: string; cta: string; id: string }[] = [
    { icon: QrCode, title: t("Invitations", "Invitations"), text: t("Créez, partagez et validez vos invitations numériques sécurisées par QR code pour tous vos événements.", "Create, share and validate your digital invitations secured by QR code for all your events."), cta: t("En savoir plus", "Learn more"), id: "invitations" },
    { icon: PartyPopper, title: t("Événements", "Events"), text: t("Découvrez des concerts, des conférences, des soirées, des formations et du sport, et achetez vos billets dans l'app.", "Discover concerts, conferences, parties, training and sports, and buy your tickets in the app."), cta: t("Explorer", "Explore"), id: "evenements" },
    { icon: BedDouble, title: t("Hôtels", "Hotels"), text: t("Réservez un hébergement chez nos hôtels partenaires : photos, équipements et tarifs réunis au même endroit.", "Book a stay at our partner hotels: photos, amenities and rates in one place."), cta: t("Trouver un hôtel", "Find a hotel"), id: "hotels" },
    { icon: Ship, title: t("Trajets", "Trips"), text: t("Achetez vos billets de bateau et de bus dans l'app. Les lignes disponibles aujourd'hui relient Kalemie, Uvira, Bukavu et Goma, et d'autres pourront suivre.", "Buy your boat and bus tickets in the app. The lines available today link Kalemie, Uvira, Bukavu and Goma, and more may follow."), cta: t("Voir les trajets", "See the trips"), id: "trajets" },
  ];

  const faq = [
    { q: t("Faut-il un abonnement ?", "Do I need a subscription?"), a: t("Non. Le compte est gratuit. Vous payez seulement ce que vous achetez : une invitation, un billet, une chambre ou un trajet.", "No. The account is free. You only pay for what you buy: an invitation, a ticket, a room or a trip.") },
    { q: t("Comment payer ?", "How do I pay?"), a: t("Par Mobile Money (M-Pesa, Airtel Money, Orange Money), en dollars ou en francs congolais.", "By Mobile Money (M-Pesa, Airtel Money, Orange Money), in US dollars or Congolese francs.") },
    { q: t("Mon QR code marche-t-il sans internet ?", "Does my QR code work without internet?"), a: t("Oui. Vos billets et invitations gardent leur QR code dans l'application, et l'agent qui scanne peut les valider même quand le réseau est coupé.", "Yes. Your tickets and invitations keep their QR code in the app, and the agent scanning them can validate them even when the network is down.") },
    { q: t("Mes invités doivent-ils installer l'application ?", "Do my guests have to install the app?"), a: t("Non. Ils ouvrent le lien que vous leur envoyez, voient l'invitation et confirment leur présence en quelques secondes.", "No. They open the link you send them, see the invitation and confirm their attendance in a few seconds.") },
    { q: t("Aliko Event est-il réservé à certaines villes ?", "Is Aliko Event limited to certain cities?"), a: t("Non, il est ouvert à tous et disponible en français, en anglais et en kiswahili. Seules les lignes de transport sont limitées pour le moment : celles qui sont ouvertes relient Kalemie, Uvira, Bukavu et Goma, et d'autres pourront s'ajouter.", "No, it is open to everyone and available in French, English and Kiswahili. Only transport lines are limited for now: the open ones link Kalemie, Uvira, Bukavu and Goma, and more may be added.") },
    { q: t("Sur quels téléphones puis-je l'installer ?", "Which phones can I install it on?"), a: t("Sur Android dès maintenant (fichier à télécharger). La version iPhone arrive plus tard.", "On Android right now (a file to download). The iPhone version is coming later.") },
    { q: t("Je gère un hôtel ou une compagnie de transport : comment rejoindre Aliko Event ?", "I run a hotel or a transport company: how do I join Aliko Event?"), a: t("Consultez la page Partenaires puis écrivez-nous : nous vous présentons le fonctionnement et les conditions avant tout engagement.", "See the Partners page then write to us: we explain how it works and the terms before any commitment.") },
  ];

  return (
    <>
      <SiteHeader />
      <main>
        {/* Héros */}
        <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-20 md:grid-cols-12 md:px-6 md:pt-20 md:pb-28">
          <div className="flex flex-col gap-6 md:col-span-7">
            <span className="bg-muted text-primary inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium">
              <Globe className="size-3.5" aria-hidden /> {t("Ouvert à tous, en français, anglais et kiswahili", "Open to everyone, in French, English and Kiswahili")}
            </span>
            <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-5xl md:leading-[1.1]">
              {t("Un seul compte. Vos invitations, événements, hôtels et trajets dans la poche.", "One account. Your invitations, events, hotels and trips in your pocket.")}
            </h1>
            <p className="text-muted-foreground max-w-2xl text-lg leading-relaxed">
              {t(
                "Simplifiez vos sorties, vos séjours et vos déplacements. Créez, réservez, payez par Mobile Money et profitez l'esprit tranquille.",
                "Simplify your outings, your stays and your travels. Create, book, pay by Mobile Money and enjoy with peace of mind.",
              )}
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link href="/telecharger" className="inline-flex items-center gap-3 rounded-xl bg-[#0c0b09] px-5 py-3 text-white shadow-md transition hover:bg-black">
                <Download className="size-6" aria-hidden />
                <span className="text-left">
                  <span className="block text-[10px] uppercase opacity-80">{t("Disponible sur", "Available on")}</span>
                  <span className="block text-sm font-semibold">Android</span>
                </span>
              </Link>
              <span className="inline-flex items-center gap-3 rounded-xl bg-[#0c0b09] px-5 py-3 text-white opacity-60 shadow-md" aria-disabled="true">
                <Smartphone className="size-6" aria-hidden />
                <span className="text-left">
                  <span className="block text-[10px] uppercase opacity-80">{t("Bientôt sur", "Coming soon on")}</span>
                  <span className="block text-sm font-semibold">App Store</span>
                </span>
              </span>
            </div>
            <div className="text-muted-foreground flex flex-wrap items-center gap-6 pt-2 text-sm">
              <span className="flex items-center gap-2"><BadgeCheck className="text-primary size-5" aria-hidden /> {t("100 % sécurisé", "100% secure")}</span>
              <span className="flex items-center gap-2"><WifiOff className="text-primary size-5" aria-hidden /> {t("Mode hors-ligne", "Offline mode")}</span>
            </div>
          </div>

          {/* Téléphone */}
          <div className="relative flex justify-center md:col-span-5">
            <div aria-hidden className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-tr from-[#0b6e4f]/20 to-[#fed65b]/25 blur-2xl" />
            <div className="border-muted h-[560px] w-[290px] rounded-[40px] border-4 bg-[#0c0b09] p-3 shadow-2xl" aria-hidden>
              <div className="bg-background flex h-full flex-col justify-between overflow-hidden rounded-[32px] p-4">
                <div className="flex items-center justify-between px-2 pt-1 text-xs font-medium">
                  <span>09:41</span>
                  <span className="h-4 w-20 rounded-full bg-[#0c0b09]" />
                  <span className="w-8" />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <div className="text-muted-foreground text-xs">{t("Bonjour, Christian", "Hello, Christian")}</div>
                    <div className="text-primary text-xl font-bold">Aliko Event</div>
                  </div>
                  <div className="bg-accent text-primary flex size-10 items-center justify-center rounded-full text-sm font-bold">C</div>
                </div>
                <div className="my-2 grid grid-cols-2 gap-2">
                  {[
                    [Ticket, t("Invitations", "Invitations")],
                    [PartyPopper, t("Événements", "Events")],
                    [BedDouble, t("Hôtels", "Hotels")],
                    [Ship, t("Transport", "Transport")],
                  ].map(([Icon, label], i) => {
                    const I = Icon as typeof Ticket;
                    return (
                      <div key={i} className="bg-secondary flex items-center gap-2 rounded-xl border p-2.5">
                        <I className="text-primary size-4" />
                        <span className="text-xs font-semibold">{label as string}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="my-1 grid grid-cols-2 gap-2">
                  <div className="bg-secondary flex flex-col gap-1 rounded-xl border p-3">
                    <Ticket className="text-primary size-5" />
                    <span className="text-xs font-semibold">{t("Invitations", "Invitations")}</span>
                    <span className="text-muted-foreground text-[10px]">{t("2 actives", "2 active")}</span>
                  </div>
                  <div className="bg-secondary flex flex-col gap-1 rounded-xl border p-3">
                    <BedDouble className="text-primary size-5" />
                    <span className="text-xs font-semibold">{t("Hôtels", "Hotels")}</span>
                    <span className="text-muted-foreground text-[10px]">{t("Chambre confirmée", "Room confirmed")}</span>
                  </div>
                </div>
                <div className="bg-muted rounded-xl border p-3">
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span>{t("Votre prochain trajet", "Your next trip")}</span>
                    <span className="text-primary">{t("En cours", "In progress")}</span>
                  </div>
                  <div className="text-muted-foreground text-[11px]">{t("Départ prévu à 14:00 • Bateau rapide", "Departure at 14:00 • Fast boat")}</div>
                </div>
                <div className="flex items-center justify-around border-t pt-2">
                  <Zap className="text-primary size-5" />
                  <PartyPopper className="text-muted-foreground size-5" />
                  <BedDouble className="text-muted-foreground size-5" />
                  <Ship className="text-muted-foreground size-5" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Les 4 services */}
        <section className="bg-secondary scroll-mt-16 px-4 py-20 md:px-6">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto mb-14 max-w-2xl text-center">
              <h2 className="mb-4 text-3xl font-extrabold tracking-tight md:text-4xl">{t("Tout ce dont vous avez besoin", "Everything you need")}</h2>
              <p className="text-muted-foreground text-lg">
                {t("Une suite complète de services pensés pour simplifier votre quotidien et vos voyages en RDC.", "A complete suite of services designed to simplify your daily life and your travels in DR Congo.")}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {services.map((s) => (
                <div key={s.title} className="bg-background flex flex-col justify-between rounded-2xl border p-8">
                  <div>
                    <div className="bg-primary/10 text-primary mb-6 flex size-14 items-center justify-center rounded-2xl">
                      <s.icon className="size-7" aria-hidden />
                    </div>
                    <h3 className="mb-3 text-xl font-semibold">{s.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{s.text}</p>
                  </div>
                  <Link href={`/fonctionnalites#${s.id}`} className="text-primary mt-6 flex items-center justify-between border-t pt-5 text-sm font-medium">
                    <span>{s.cta}</span>
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pensé pour la RDC */}
        <section className="mx-auto max-w-7xl px-4 py-20 md:px-6">
          <div className="bg-muted grid items-center gap-12 rounded-3xl p-8 md:grid-cols-12 md:p-14">
            <div className="flex flex-col gap-6 md:col-span-6">
              <span className="bg-primary/10 text-primary inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium">
                <Globe className="size-3.5" aria-hidden /> {t("Simple partout", "Simple everywhere")}
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">{t("Pensé pour tous", "Designed for everyone")}</h2>
              <p className="text-muted-foreground text-lg leading-relaxed">
                {t(
                  "Aliko Event est ouvert à tous et parle plusieurs langues. Le paiement mobile est intégré et l'app fonctionne même lorsque la connexion internet est instable.",
                  "Aliko Event is open to everyone and speaks several languages. Mobile payment is built in and the app works even when the internet connection is unstable.",
                )}
              </p>
              <div className="grid gap-4 pt-2 sm:grid-cols-3">
                {[
                  [Banknote, t("Mobile Money", "Mobile Money"), t("M-Pesa, Airtel, Orange · USD / CDF", "M-Pesa, Airtel, Orange · USD / CDF")],
                  [Globe, t("3 langues", "3 languages"), t("Français, English, Kiswahili", "Français, English, Kiswahili")],
                  [QrCode, t("QR code hors-ligne", "Offline QR code"), t("Valide sans internet", "Valid without internet")],
                ].map(([Icon, title, sub], i) => {
                  const I = Icon as typeof Banknote;
                  return (
                    <div key={i} className="bg-background flex flex-col gap-2 rounded-xl border p-4">
                      <I className="text-primary size-6" aria-hidden />
                      <span className="text-sm font-semibold">{title as string}</span>
                      <span className="text-muted-foreground text-xs">{sub as string}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="md:col-span-6">
              <div className="relative h-[360px] overflow-hidden rounded-2xl shadow-xl md:h-[400px]">
                <LakeScene />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#0c0b09]/80 via-[#0c0b09]/20 to-transparent p-8 text-white">
                  <div className="text-xl font-bold">{t("Où que vous soyez, restez connecté", "Wherever you are, stay connected")}</div>
                  <p className="mt-2 text-xs opacity-90">{t("Vos invitations, vos billets et vos réservations avec un seul compte.", "Your invitations, tickets and bookings with a single account.")}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Partenaires */}
        <section className="mx-auto max-w-7xl scroll-mt-16 px-4 py-6 md:px-6">
          <div className="bg-primary text-primary-foreground relative flex flex-col items-start justify-between gap-8 overflow-hidden rounded-3xl p-8 shadow-xl md:flex-row md:items-center md:p-12">
            <div aria-hidden className="pointer-events-none absolute -right-20 -bottom-20 size-80 rounded-full bg-white/10 blur-3xl" />
            <div className="relative z-10 flex max-w-xl flex-col gap-4">
              <span className="w-fit rounded-full bg-white/20 px-3 py-1 text-xs font-semibold tracking-wider uppercase">{t("Espace partenaires", "Partner area")}</span>
              <h2 className="text-2xl font-bold md:text-3xl">{t("Vous gérez un hôtel ou une compagnie de transport ?", "Do you run a hotel or a transport company?")}</h2>
              <p className="text-white/90">
                {t(
                  "Rejoignez le réseau Aliko Event pour digitaliser vos réservations, toucher une clientèle plus large et augmenter vos revenus dans toute la région.",
                  "Join the Aliko Event network to digitize your bookings, reach a wider clientele and increase your revenue across the region.",
                )}
              </p>
            </div>
            <div className="relative z-10 flex flex-col gap-3 sm:flex-row">
              <Link href="/contact?sujet=hotel" className="text-primary rounded-xl bg-white px-6 py-3.5 text-center text-sm font-semibold shadow-md transition hover:bg-[#fcf9f5]">
                {t("Devenir partenaire", "Become a partner")}
              </Link>
              <Link href="/partenaires" className="rounded-xl border border-white/40 px-6 py-3.5 text-center text-sm font-semibold transition hover:bg-white/10">
                {t("En savoir plus", "Learn more")}
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-16 px-4 py-20 md:px-6">
          <h2 className="mb-8 text-center text-3xl font-extrabold tracking-tight md:text-4xl">{t("Questions fréquentes", "Frequently asked questions")}</h2>
          <Accordion type="single" collapsible className="bg-background rounded-2xl border px-5">
            {faq.map((f, i) => (
              <AccordionItem key={i} value={`q${i}`}>
                <AccordionTrigger className="text-left text-base font-semibold">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        {/* Contact */}
        <section className="bg-secondary px-4 py-14 md:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="mb-3 text-3xl font-extrabold tracking-tight">{t("Une question ?", "A question?")}</h2>
            <p className="text-muted-foreground mb-6">{t("Écrivez-nous, nous vous répondons.", "Write to us and we will reply.")}</p>
            <Link href="/contact" className="bg-primary text-primary-foreground inline-flex h-11 items-center rounded-xl px-6 text-sm font-medium shadow-sm">
              {t("Nous contacter", "Contact us")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
