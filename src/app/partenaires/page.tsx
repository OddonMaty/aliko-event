import type { Metadata } from "next";
import Link from "next/link";
import { BedDouble, PartyPopper, Ship, type LucideIcon } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Partenaires", "Partners"),
    description: t(
      "Hôtels, compagnies de transport, organisateurs d'événements et centres de formation : rejoignez Aliko Event pour recevoir des réservations et vendre vos billets.",
      "Hotels, transport companies, event organizers and training centers: join Aliko Event to receive bookings and sell your tickets.",
    ),
  };
}

export default async function PartnersPage() {
  const t = await getT();

  const kinds: { icon: LucideIcon; title: string; text: string; points: string[]; subject: string }[] = [
    {
      icon: BedDouble,
      title: t("Hôtels", "Hotels"),
      text: t("Présentez votre établissement et recevez des demandes de réservation dans l'app.", "Showcase your property and receive booking requests in the app."),
      points: [
        t("Une fiche avec vos photos, vos équipements et vos tarifs", "A page with your photos, amenities and rates"),
        t("Des demandes que vous confirmez vous-même", "Requests that you confirm yourself"),
        t("Possibilité de mise en avant auprès des voyageurs", "Option to be featured to travelers"),
      ],
      subject: "hotel",
    },
    {
      icon: Ship,
      title: t("Compagnies de transport", "Transport companies"),
      text: t("Vendez vos billets de bateau ou de bus et gérez vos embarquements avec un QR code.", "Sell your boat or bus tickets and manage your boardings with a QR code."),
      points: [
        t("Vos lignes, vos horaires et vos tarifs en ligne", "Your lines, schedules and fares online"),
        t("Liste des passagers prête avant le départ", "Passenger list ready before departure"),
        t("Scan des billets à l'embarquement, même sans réseau", "Ticket scanning at boarding, even without a network"),
      ],
      subject: "transport",
    },
    {
      icon: PartyPopper,
      title: t("Organisateurs et centres de formation", "Organizers and training centers"),
      text: t("Publiez vos événements, vendez vos billets et contrôlez l'entrée.", "Publish your events, sell your tickets and control the entrance."),
      points: [
        t("Une affiche et une page pour chaque événement", "A poster and a page for each event"),
        t("Billets payés par Mobile Money, avec QR code", "Tickets paid by Mobile Money, with a QR code"),
        t("Scan à l'entrée et suivi des ventes", "Scanning at the entrance and sales tracking"),
      ],
      subject: "organizer",
    },
  ];

  const steps = [
    t("Écrivez-nous depuis la page Contact en précisant votre activité.", "Write to us from the Contact page and tell us about your business."),
    t("Nous échangeons avec vous et nous vous présentons les conditions avant tout engagement.", "We talk with you and present the terms before any commitment."),
    t("Nous créons votre espace partenaire et vous mettez vos informations en ligne.", "We create your partner space and you put your information online."),
    t("Vous recevez vos réservations ou vos ventes dans l'app.", "You receive your bookings or sales in the app."),
  ];

  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-4xl px-4 pt-8 pb-6 md:px-6 md:pt-20 md:pb-8">
          <h1 className="mb-3 text-[1.75rem] leading-tight sm:text-3xl font-extrabold tracking-tight md:text-5xl">{t("Devenez partenaire", "Become a partner")}</h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed md:text-lg">
            {t("Aliko Event met votre activité devant des voyageurs et des participants qui réservent et paient depuis leur téléphone.", "Aliko Event puts your business in front of travelers and attendees who book and pay from their phone.")}
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-4 md:grid-cols-3 md:gap-6 md:px-6 md:py-8">
          {kinds.map((k) => (
            <div key={k.subject} className="bg-card flex flex-col justify-between rounded-2xl border p-5 md:p-7">
              <div>
                <div className="bg-primary/10 text-primary mb-5 flex size-12 items-center justify-center rounded-xl">
                  <k.icon className="size-6" aria-hidden />
                </div>
                <h2 className="mb-2 text-xl font-semibold">{k.title}</h2>
                <p className="text-muted-foreground mb-4 text-sm leading-relaxed">{k.text}</p>
                <ul className="text-muted-foreground list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                  {k.points.map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>
              <Link href={`/contact?sujet=${k.subject}`} className="text-primary mt-5 flex min-h-11 items-center border-t pt-3 text-sm font-medium md:mt-6">
                {t("Nous écrire", "Write to us")}
              </Link>
            </div>
          ))}
        </section>

        <section className="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-12">
          <h2 className="mb-5 text-xl font-bold sm:text-2xl md:mb-6 md:text-3xl">{t("Comment ça marche", "How it works")}</h2>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 sm:gap-4">
                <span className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold" aria-hidden>{i + 1}</span>
                <span className="pt-1 leading-relaxed">{s}</span>
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground mt-6 text-sm leading-relaxed">
            {t("Les conditions financières (abonnement, mise en avant, commission) dépendent du type de partenaire. Nous vous les présentons clairement avant toute inscription.", "Financial terms (subscription, featuring, commission) depend on the type of partner. We present them clearly before you sign up.")}
          </p>
        </section>

        <section className="mx-auto max-w-4xl px-4 pt-4 pb-14 md:px-6 md:pb-20">
          <div className="bg-primary text-primary-foreground flex flex-col items-start justify-between gap-5 rounded-3xl p-6 sm:p-8 md:flex-row md:items-center md:p-10">
            <div>
              <h2 className="mb-1 text-2xl font-bold">{t("Parlons de votre activité", "Let's talk about your business")}</h2>
              <p className="text-white/90">{t("Un message suffit pour commencer.", "One message is enough to get started.")}</p>
            </div>
            <Link href="/contact?sujet=hotel" className="text-primary w-full rounded-xl bg-white px-6 py-3.5 text-center text-sm font-semibold shadow-md sm:w-auto">
              {t("Devenir partenaire", "Become a partner")}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
