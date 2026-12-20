import type { Metadata } from "next";
import { Mail } from "lucide-react";

import { ContactForm } from "@/components/contact-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";
import { CONTACT_EMAIL } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Contact", "Contact"),
    description: t("Une question, un partenariat, un souci avec votre compte ? Écrivez à l'équipe Aliko Event.", "A question, a partnership, a problem with your account? Write to the Aliko Event team."),
  };
}

const KINDS = ["question", "hotel", "transport", "organizer", "other"] as const;

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sujet?: string }> }) {
  const t = await getT();
  const { sujet } = await searchParams;
  const kind = (KINDS as readonly string[]).includes(sujet ?? "") ? (sujet as (typeof KINDS)[number]) : "question";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-20">
        <h1 className="mb-3 text-[1.75rem] leading-tight font-extrabold tracking-tight sm:text-3xl md:text-5xl">{t("Contact", "Contact")}</h1>
        <p className="text-muted-foreground mb-6 max-w-xl text-base leading-relaxed md:mb-8 md:text-lg">
          {t("Une question, un partenariat, un souci avec votre compte ? Écrivez-nous, nous vous répondons.", "A question, a partnership, a problem with your account? Write to us and we will reply.")}
        </p>
        {CONTACT_EMAIL && (
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary mb-8 inline-flex items-center gap-2 text-sm font-medium">
            <Mail className="size-4" aria-hidden /> {CONTACT_EMAIL}
          </a>
        )}
        <ContactForm initialKind={kind} />
      </main>
      <SiteFooter />
    </>
  );
}
