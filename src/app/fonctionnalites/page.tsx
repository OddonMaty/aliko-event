import type { Metadata } from "next";
import Link from "next/link";
import { BedDouble, Globe, PartyPopper, QrCode, Ship, WifiOff, Banknote, type LucideIcon } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Fonctionnalités", "Features"),
    description: t(
      "Comment fonctionnent les invitations, les billets d'événements, les hôtels et les trajets d'Aliko Event, étape par étape.",
      "How Aliko Event invitations, event tickets, hotels and trips work, step by step.",
    ),
  };
}

type Service = { id: string; icon: LucideIcon; title: string; status: "live" | "soon"; intro: string; steps: string[]; notes: string[] };

export default async function FeaturesPage() {
  const t = await getT();

  const services: Service[] = [
    {
      id: "invitations",
      icon: QrCode,
      title: t("Invitations", "Invitations"),
      status: "live",
      intro: t("Créez une invitation numérique pour un mariage, un anniversaire, un baptême, une conférence ou toute autre occasion, et suivez les réponses de vos invités.", "Create a digital invitation for a wedding, a birthday, a christening, a conference or any other occasion, and follow your guests' replies."),
      steps: [
        t("Choisissez un modèle parmi ceux de votre type d'événement.", "Pick a template from those for your type of event."),
        t("Personnalisez-le : textes, photos, programme, boissons, langue de l'invitation.", "Customize it: texts, photos, program, drinks, language of the invitation."),
        t("Payez par Mobile Money. Le prix dépend de la formule et du nombre d'invités.", "Pay by Mobile Money. The price depends on the plan and the number of guests."),
        t("Envoyez le lien à vos invités, par WhatsApp ou SMS. Ils n'ont pas besoin de compte.", "Send the link to your guests by WhatsApp or SMS. They do not need an account."),
        t("Suivez les réponses en temps réel et scannez le QR code de chaque invité à l'entrée.", "Follow the replies in real time and scan each guest's QR code at the entrance."),
      ],
      notes: [
        t("Chaque invité reçoit son propre QR code.", "Each guest gets their own QR code."),
        t("Vos invités peuvent laisser un message dans le livre d'or.", "Your guests can leave a message in the guestbook."),
        t("L'invitation est supprimée automatiquement quelque temps après l'événement.", "The invitation is deleted automatically some time after the event."),
      ],
    },
    {
      id: "evenements",
      icon: PartyPopper,
      title: t("Événements", "Events"),
      status: "live",
      intro: t("Trouvez des concerts, des conférences, des soirées, des formations ou du sport, et achetez vos billets dans l'app.", "Find concerts, conferences, parties, training or sports, and buy your tickets in the app."),
      steps: [
        t("Parcourez les événements par catégorie.", "Browse events by category."),
        t("Choisissez vos billets et payez par Mobile Money.", "Choose your tickets and pay by Mobile Money."),
        t("Recevez votre billet avec son QR code dans l'app. Vous pouvez aussi le télécharger en PDF.", "Get your ticket with its QR code in the app. You can also download it as a PDF."),
        t("Présentez le QR code à l'entrée : il est scanné et validé sur place.", "Show the QR code at the entrance: it is scanned and validated on the spot."),
      ],
      notes: [
        t("Si un événement est annulé, les acheteurs sont remboursés.", "If an event is cancelled, buyers are refunded."),
        t("Les organisateurs et les centres de formation publient leurs événements et vendent leurs billets.", "Organizers and training centers publish their events and sell their tickets."),
        t("Vous pouvez annuler vous-même avant la date limite fixée pour l'événement.", "You can cancel yourself before the deadline set for the event."),
      ],
    },
    {
      id: "hotels",
      icon: BedDouble,
      title: t("Hôtels", "Hotels"),
      status: "live",
      intro: t("Réservez un hébergement chez nos hôtels partenaires.", "Book a stay at our partner hotels."),
      steps: [
        t("Parcourez les hôtels partenaires : photos, équipements, tarifs.", "Browse the partner hotels: photos, amenities, rates."),
        t("Envoyez une demande de réservation avec vos dates et le type de chambre.", "Send a booking request with your dates and the room type."),
        t("L'hôtel confirme votre demande.", "The hotel confirms your request."),
        t("Vous êtes prévenu dans l'app et retrouvez votre réservation dans Mes Pass.", "You are notified in the app and find your booking in My Passes."),
      ],
      notes: [
        t("Pour l'instant, la réservation se fait par demande puis confirmation, sans paiement en ligne.", "For now, booking works by request then confirmation, with no online payment."),
        t("Les coordonnées de l'hôtel restent protégées : tout passe par l'app.", "The hotel's contact details stay protected: everything goes through the app."),
      ],
    },
    {
      id: "trajets",
      icon: Ship,
      title: t("Trajets", "Trips"),
      status: "soon",
      intro: t("Achetez vos billets de bateau et de bus dans l'app. Ce service arrive bientôt.", "Buy your boat and bus tickets in the app. This service is coming soon."),
      steps: [
        t("Choisissez la ligne, la date et l'horaire.", "Choose the line, the date and the time."),
        t("Indiquez les passagers : le nom de chaque personne figure sur la liste d'embarquement.", "Enter the passengers: each person's name goes on the boarding list."),
        t("Payez par Mobile Money et recevez votre billet avec son QR code.", "Pay by Mobile Money and get your ticket with its QR code."),
        t("À l'embarquement, l'agent scanne votre QR code, même sans réseau.", "At boarding, the agent scans your QR code, even without a network."),
      ],
      notes: [
        t("Les lignes ouvertes pour le moment relient Kalemie, Uvira, Bukavu et Goma.", "The lines open for now link Kalemie, Uvira, Bukavu and Goma."),
        t("D'autres lignes pourront s'ajouter avec le temps.", "More lines may be added over time."),
      ],
    },
  ];

  const common: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: Globe, title: t("Un seul compte, plusieurs langues", "One account, several languages"), text: t("Le même compte sert pour tous les services. L'app existe en français, en anglais et en kiswahili.", "The same account works for every service. The app is available in French, English and Kiswahili.") },
    { icon: Banknote, title: t("Mobile Money, en USD ou en CDF", "Mobile Money, in USD or CDF"), text: t("Payez avec M-Pesa, Airtel Money ou Orange Money, dans la devise de votre choix.", "Pay with M-Pesa, Airtel Money or Orange Money, in the currency of your choice.") },
    { icon: WifiOff, title: t("QR codes qui marchent hors-ligne", "QR codes that work offline"), text: t("Vos billets et invitations gardent leur QR code dans l'app, même quand le réseau est coupé.", "Your tickets and invitations keep their QR code in the app, even when the network is down.") },
  ];

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pt-8 pb-6 md:px-6 md:pt-20 md:pb-8">
          <h1 className="mb-3 text-[1.75rem] leading-tight sm:text-3xl font-extrabold tracking-tight md:text-5xl">{t("Comment fonctionne Aliko Event", "How Aliko Event works")}</h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed md:text-lg">
            {t("Une seule application, quatre services. Voici comment chacun fonctionne, étape par étape.", "One app, four services. Here is how each one works, step by step.")}
          </p>
          <nav aria-label={t("Services", "Services")} className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 md:mx-0 md:mt-8 md:px-0">
            {services.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="bg-secondary hover:bg-accent shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors">
                {s.title}
              </a>
            ))}
          </nav>
        </section>

        {services.map((s) => (
          <section key={s.id} id={s.id} className="mx-auto max-w-4xl scroll-mt-20 px-4 py-4 md:px-6 md:py-8">
            <div className="bg-card rounded-3xl border p-5 sm:p-6 md:p-10">
              <div className="mb-5 flex flex-wrap items-center gap-3 md:mb-6 md:gap-4">
                <div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl">
                  <s.icon className="size-7" aria-hidden />
                </div>
                <h2 className="text-xl font-bold sm:text-2xl md:text-3xl">{s.title}</h2>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.status === "live" ? "bg-primary/10 text-primary" : "bg-accent text-foreground"}`}>
                  {s.status === "live" ? t("Disponible", "Available") : t("Bientôt", "Coming soon")}
                </span>
              </div>
              <p className="text-muted-foreground mb-6 max-w-2xl leading-relaxed">{s.intro}</p>
              <ol className="mb-6 space-y-4">
                {s.steps.map((step, i) => (
                  <li key={i} className="flex gap-3 sm:gap-4">
                    <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold" aria-hidden>{i + 1}</span>
                    <span className="pt-1 text-[15px] leading-relaxed sm:text-base">{step}</span>
                  </li>
                ))}
              </ol>
              <div className="bg-secondary rounded-2xl p-4 sm:p-5">
                <h3 className="mb-2 text-sm font-semibold">{t("À savoir", "Good to know")}</h3>
                <ul className="text-muted-foreground list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                  {s.notes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </div>
            </div>
          </section>
        ))}

        <section className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-12">
          <h2 className="mb-5 text-xl font-bold sm:text-2xl md:mb-6 md:text-3xl">{t("Pour tous les services", "For every service")}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {common.map((c) => (
              <div key={c.title} className="bg-card rounded-2xl border p-5 md:p-6">
                <c.icon className="text-primary mb-3 size-6" aria-hidden />
                <h3 className="mb-1.5 font-semibold">{c.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{c.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pt-4 pb-14 md:px-6 md:pb-20">
          <div className="bg-primary text-primary-foreground flex flex-col items-start justify-between gap-5 rounded-3xl p-6 sm:p-8 md:flex-row md:items-center md:p-10">
            <div>
              <h2 className="mb-1 text-2xl font-bold">{t("Prêt à essayer ?", "Ready to try it?")}</h2>
              <p className="text-white/90">{t("Téléchargez l'app et créez votre compte gratuitement.", "Download the app and create your account for free.")}</p>
            </div>
            <Link href="/telecharger" className="text-primary w-full rounded-xl bg-white px-6 py-3.5 text-center text-sm font-semibold shadow-md sm:w-auto">
              {t("Télécharger l'app", "Download the app")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
