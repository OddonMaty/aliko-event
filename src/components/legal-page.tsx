import Link from "next/link";
import { FlaskConical } from "lucide-react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Separator } from "@/components/ui/separator";
import { getT } from "@/lib/i18n-server";
import { CONTACT_EMAIL, legalLinks, legalUpdated } from "@/lib/legal";
import { isTestPayments } from "@/lib/testmode";
import { cn } from "@/lib/utils";

export async function LegalPage({ title, intro, current, children }: { title: string; intro: string; current: string; children: React.ReactNode }) {
  const t = await getT();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label={t("Pages légales", "Legal pages")} className="flex flex-wrap gap-x-5 gap-y-2 text-sm lg:flex-col lg:gap-3">
            {legalLinks(t).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.href === current ? "page" : undefined}
                className={cn("hover:text-foreground transition-colors", l.href === current ? "text-primary font-medium" : "text-muted-foreground")}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </aside>
        <article className="max-w-3xl">
          <h1 className="text-4xl sm:text-6xl">{title}</h1>
          <p className="text-muted-foreground mt-3 text-sm">{t("Dernière mise à jour :", "Last updated:")} {legalUpdated(t.lang)}</p>
          {t.lang === "sw" && (
            <p className="text-muted-foreground mt-2 text-sm italic">
              Maandishi haya ya kisheria yanapatikana kwa Kifaransa. Endapo kuna tofauti, toleo la Kifaransa ndilo linalotumika.
            </p>
          )}
          {t.lang === "en" && (
            <p className="text-muted-foreground mt-2 text-sm italic">
              This English version is provided for convenience. In case of discrepancy, the French version prevails.
            </p>
          )}
          <p className="mt-6 text-lg leading-relaxed">{intro}</p>
          {isTestPayments() && (
            <div className="bg-accent/40 mt-8 flex items-start gap-3 rounded-lg border p-4 text-sm">
              <FlaskConical className="text-primary mt-0.5 size-4 shrink-0" />
              <p>{t("Aliko Event est actuellement en phase de test : les paiements sont simulés et aucun argent réel n'est prélevé.", "Aliko Event is currently in a test phase: payments are simulated and no real money is charged.")}</p>
            </div>
          )}
          <Separator className="my-10" />
          <div className="space-y-10">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-3xl">{title}</h2>
      <div className="text-muted-foreground space-y-4 leading-relaxed [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_strong]:text-foreground">{children}</div>
    </section>
  );
}

export async function ContactLine() {
  const t = await getT();
  return CONTACT_EMAIL ? (
    <p>
      {t("Pour toute question, écrivez-nous à", "For any question, write to us at")}{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline-offset-4 hover:underline">
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  ) : (
    <p>{t("L'adresse de contact du support sera communiquée sur le site dès l'ouverture officielle du service.", "The support contact address will be published on the site as soon as the service officially opens.")}</p>
  );
}
