import Link from "next/link";
import { Check, Link2, Lock, ShieldCheck } from "lucide-react";

import { CategoryIcon } from "@/components/category-icon";
import { InvitationCover } from "@/components/invitation/invitation-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TemplateCard } from "@/components/template-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BASE_GUESTS, CATEGORIES, getCategory, minPriceForTier, priceUsdCents, TIERS, TIER_INFO } from "@/lib/catalog";
import { sampleContent } from "@/lib/content";
import { q } from "@/lib/db";
import { fmtEventDay } from "@/lib/event-format";
import { EVENT_KINDS, SAMPLE_EVENTS } from "@/lib/m-events";
import { loadCatalog } from "@/lib/settings";
import { formatUsdCents } from "@/lib/money";
import { getT } from "@/lib/i18n-server";
import { td } from "@/lib/i18n";
import { getTemplate, TEMPLATES, templatesForCategory } from "@/lib/templates";

const TRUST_ICONS = [ShieldCheck, Link2, Lock];

export default async function HomePage() {
  await loadCatalog();
  const t = await getT();
  const lang = t.lang;
  const STEPS = [
    { title: t("Choisissez", "Choose"), text: t("Le type d'événement, puis le design qui vous ressemble.", "The type of event, then the design that suits you.") },
    { title: t("Payez une fois", "Pay once"), text: t("Par Mobile Money ou par carte. Aucun abonnement.", "By Mobile Money or by card. No subscription.") },
    { title: t("Personnalisez", "Personalize"), text: t("Vos textes, vos photos, le lieu et le programme de la journée.", "Your text, your photos, the venue and the schedule for the day.") },
    { title: t("Partagez", "Share"), text: t("Vous recevez un lien et un QR code. Chaque invité peut avoir le sien.", "You get a link and a QR code. Each guest can have their own.") },
  ];
  const FAQ = [
    { q: t("Faut-il un abonnement ?", "Do I need a subscription?"), a: t("Non. Vous payez une seule fois, par invitation, selon l'événement et la formule choisie.", "No. You pay once, per invitation, depending on the event and the plan you choose.") },
    { q: t("Comment payer ?", "How do I pay?"), a: t("Par Mobile Money (M-Pesa, Airtel Money ou Orange Money) ou par carte bancaire, en dollars ou en francs congolais.", "By Mobile Money (M-Pesa, Airtel Money or Orange Money) or by bank card, in US dollars or Congolese francs.") },
    { q: t("Mes invités doivent-ils créer un compte ?", "Do my guests need to create an account?"), a: t("Non. Ils ouvrent le lien, voient l'invitation et confirment leur présence en quelques secondes.", "No. They open the link, see the invitation and confirm their attendance in a few seconds.") },
    { q: t("Puis-je modifier mon invitation après l'avoir publiée ?", "Can I edit my invitation after publishing it?"), a: t("Oui. Vos modifications apparaissent immédiatement sur le même lien, sans le renvoyer.", "Yes. Your changes appear immediately on the same link, with no need to resend it.") },
    { q: t("Mon invitation est-elle protégée ?", "Is my invitation protected?"), a: t("Votre lien est unique et impossible à deviner, les moteurs de recherche ne le référencent pas, et seul vous voyez les réponses de vos invités.", "Your link is unique and impossible to guess, search engines do not index it, and only you can see your guests' replies.") },
    { q: t("Combien de temps reste-t-elle en ligne ?", "How long does it stay online?"), a: t("Jusqu'à la fin du jour de votre événement (minuit, heure de Kinshasa). Elle est ensuite supprimée automatiquement : pensez à télécharger la liste de vos invités avant.", "Until the end of the day of your event (midnight, Kinshasa time). It is then deleted automatically: remember to download your guest list beforehand.") },
  ];
  const TRUST = [
    { title: t("Paiement vérifié", "Verified payment"), text: t("Votre invitation n'est activée qu'une fois le paiement confirmé par FlexPay.", "Your invitation is only activated once the payment is confirmed by FlexPay.") },
    { title: t("Lien impossible à deviner", "Link impossible to guess"), text: t("Personne ne peut tomber sur votre invitation par hasard, ni la retrouver sur Google.", "No one can stumble upon your invitation by chance, or find it on Google.") },
    { title: t("Réponses privées", "Private replies"), text: t("Vous seul voyez qui vient. Les réponses sont supprimées après l'événement.", "Only you can see who is coming. Replies are deleted after the event.") },
  ];
  const realEvents = await q<{ slug: string; kind: string; title: string; city: string; startsAt: string; from: number; cover: string | null }>`
    SELECT e.slug, e.cover_url AS cover, e.kind, e.title, e.city, e.starts_at::text AS "startsAt",
      COALESCE((SELECT min(price_usd_cents) FROM ticket_types tt WHERE tt.event_id = e.id), 0)::int AS "from"
    FROM events e WHERE e.status = 'published' AND e.starts_at > now() - interval '1 day' ORDER BY e.starts_at LIMIT 40`;
  const heroTemplate = getTemplate("recit-nuit") ?? TEMPLATES[0];
  const heroContent = sampleContent("mariage", undefined, lang);
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero : l'invitation elle-même, sur un téléphone */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-14 lg:grid-cols-[1.15fr_0.85fr] lg:pt-20 lg:pb-28">
          <div>
            <h1 className="max-w-[14ch] text-[2.8rem] leading-[1] text-balance sm:text-7xl lg:text-[5.5rem]">
              {t("Une invitation qui s'ouvre sur le téléphone de chaque invité.", "An invitation that opens on every guest's phone.")}
            </h1>
            <p className="text-muted-foreground mt-5 max-w-md text-base sm:text-lg leading-relaxed">
              {t("Choisissez un design, ajoutez vos photos, le lieu et le programme. Vous recevez un lien et un QR code à partager, et vos invités répondent d'un geste.", "Choose a design, add your photos, the venue and the schedule. You get a link and a QR code to share, and your guests reply with a tap.")}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/modeles">{t("Voir les modèles", "Browse templates")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                <Link href="#comment">{t("Comment ça marche", "How it works")}</Link>
              </Button>
            </div>
            <p className="text-muted-foreground mt-6 text-sm">
              {t(`Paiement unique dès ${formatUsdCents(minPriceForTier("essentiel"))} pour ${BASE_GUESTS} invités, sans abonnement.`, `One-time payment from ${formatUsdCents(minPriceForTier("essentiel"))} for ${BASE_GUESTS} guests, no subscription.`)}
            </p>
          </div>

          <div className="mx-auto w-full max-w-[320px]">
            <div className="relative">
              <div className="border-primary/40 absolute -top-4 -right-4 h-full w-full rounded-[2.4rem] border" aria-hidden />
              <div className="bg-background relative overflow-hidden rounded-[2.2rem] border-[7px] border-[#26231d] shadow-2xl">
                <div className="pointer-events-none h-[470px] overflow-hidden" aria-hidden>
                  <div className="w-[125%] origin-top-left scale-[0.8]">
                    <InvitationCover content={heroContent} template={heroTemplate} />
                  </div>
                </div>
              </div>
            </div>
            <p className="text-muted-foreground mt-7 text-center text-sm">
              {t("Modèle", "Template")}{" "}
              <Link href={`/modeles/${heroTemplate.id}`} className="text-foreground underline-offset-4 hover:underline">
                {td(lang, heroTemplate.name)}
              </Link>
              {t(", avec un texte d'exemple.", ", with sample text.")}
            </p>
          </div>
        </section>

        <Separator />

        {/* Événements : petites cartes avec le nombre de modèles */}
        <section className="mx-auto max-w-6xl px-5 py-10 lg:py-28">
          <div className="mb-8 lg:mb-12 max-w-xl">
            <h2 className="text-3xl sm:text-5xl">{t("Pour quel événement ?", "For which event?")}</h2>
            <p className="text-muted-foreground mt-4">{t("Chaque type d'événement a ses textes d'exemple, ses designs et son tarif.", "Each type of event has its own sample text, designs and pricing.")}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORIES.map((c) => {
              const n = templatesForCategory(c.id).length;
              return (
                <Link
                  key={c.id}
                  href={`/modeles?categorie=${c.id}`}
                  className="bg-card hover:border-primary/60 focus-visible:border-primary group flex flex-col items-center gap-3 rounded-xl border p-4 text-center sm:p-6 outline-none transition-colors"
                >
                  <CategoryIcon name={c.icon} className="text-primary size-7" />
                  <span className="font-medium">{td(lang, c.label)}</span>
                  <span className="text-muted-foreground text-sm">
                    {n} {n > 1 ? t("modèles", "templates") : t("modèle", "template")}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <Separator />

        {/* Invitations classées par catégorie */}
        <section className="mx-auto max-w-6xl space-y-12 px-5 py-10 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-5xl">{t("Nos invitations", "Our invitations")}</h2>
            <Button asChild variant="outline"><Link href="/modeles">{t("Voir tous les modèles", "See all templates")}</Link></Button>
          </div>
          {CATEGORIES.map((c) => {
            const list = templatesForCategory(c.id).slice(0, 5);
            if (!list.length) return null;
            return (
              <div key={c.id}>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-2xl">{td(lang, c.label)}</h3>
                  <Link href={`/modeles?categorie=${c.id}`} className="text-primary text-sm hover:underline">{t("Voir tout", "See all")}</Link>
                </div>
                <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
                  {list.map((tpl) => (
                    <div key={tpl.id} className="w-40 shrink-0 sm:w-52"><TemplateCard template={tpl} category={c.id} compact /></div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        <Separator />

        {/* Événements : billets en ligne */}
        <section className="mx-auto max-w-6xl space-y-10 px-5 py-10 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-3xl sm:text-5xl">{t("Événements", "Events")}</h2>
              <p className="text-muted-foreground mt-4">{t("Concerts, soirées, conférences : achetez votre billet en ligne et entrez avec votre QR code.", "Concerts, parties, conferences: buy your ticket online and get in with your QR code.")}</p>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline"><Link href="/evenements">{t("Tous les événements", "All events")}</Link></Button>
              <Button asChild><Link href="/organisateur/nouveau">{t("Vendre mes billets", "Sell my tickets")}</Link></Button>
            </div>
          </div>
          {realEvents.length > 0 ? (
            <div>
              <h3 className="mb-4 font-serif text-2xl">{t("À l'affiche", "Now showing")}</h3>
              <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
                {realEvents.map((e) => (
                  <Link key={e.slug} href={`/evenements/${e.slug}`} className="w-44 shrink-0 sm:w-56">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={e.cover ?? `/api/m/poster/${e.slug}`} alt={e.title} loading="lazy" className="aspect-[3/4] w-full rounded-sm object-cover ring-1 ring-border" />
                    <div className="mt-2 truncate font-medium">{e.title}</div>
                    <div className="text-muted-foreground truncate text-xs">{fmtEventDay(e.startsAt)}{e.city ? ` · ${e.city}` : ""}</div>
                    <div className="text-primary text-sm">{e.from === 0 ? t("Gratuit", "Free") : `${t("dès", "from")} ${formatUsdCents(e.from)}`}</div>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            EVENT_KINDS.map((k) => {
              const demo = SAMPLE_EVENTS.filter((e) => e.kind === k.id);
              if (!demo.length) return null;
              return (
                <div key={k.id}>
                  <h3 className="mb-4 font-serif text-2xl">{k.label}</h3>
                  <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
                    {demo.map((e) => (
                      <Link key={e.id} href="/organisateur/nouveau" className="w-40 shrink-0 sm:w-52">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/m/poster/${e.id}`} alt={e.title} loading="lazy" className="aspect-[3/4] w-full rounded-sm object-cover ring-1 ring-border" />
                        <div className="mt-2 truncate font-medium">{e.title}</div>
                        <div className="text-muted-foreground truncate text-xs">{t("Exemple d'affiche", "Sample poster")} · {e.place}</div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>

        <Separator className="hidden md:block" />

        {/* Étapes : une vraie séquence */}
        <section id="comment" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-7 lg:py-28">
          <h2 className="max-w-xl text-xl md:text-5xl">{t("De l'idée au lien partagé, en quatre étapes.", "From idea to shared link, in four steps.")}</h2>
          <ol className="bg-card mt-4 divide-y rounded-2xl border md:hidden">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex items-start gap-3 px-4 py-3">
                <span className="bg-primary/15 text-primary mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">{i + 1}</span>
                <div className="min-w-0">
                  <h3 className="font-sans text-[15px] leading-tight font-medium">{s.title}</h3>
                  <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <ol className="mt-14 hidden gap-10 md:grid md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t pt-5">
                <span className="numeral text-primary font-serif text-5xl leading-none lg:text-6xl">{i + 1}</span>
                <h3 className="mt-3 font-serif text-2xl">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <Separator className="hidden md:block" />

        {/* Tarifs */}
        <section id="tarifs" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-7 lg:py-28">
          <div className="mb-4 max-w-xl lg:mb-12">
            <h2 className="text-xl md:text-5xl">{t("Un prix, payé une seule fois.", "One price, paid once.")}</h2>
            <p className="text-muted-foreground mt-1.5 text-[13px] leading-snug md:mt-4 md:text-base">
              {t("Le tarif dépend du type d'événement, de la formule et du nombre d'invités. Vous payez en dollars ou en francs congolais.", "The price depends on the type of event, the plan and the number of guests. You pay in US dollars or Congolese francs.")}
            </p>
          </div>
          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 md:hidden">
            {TIERS.map((tier) => {
              const info = TIER_INFO[tier];
              const highlighted = tier === "standard";
              return (
                <div key={tier} className={`bg-card flex w-[72%] shrink-0 snap-start flex-col rounded-2xl border p-4 ${highlighted ? "border-primary" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-serif text-xl leading-none font-semibold">{td(lang, info.label)}</p>
                    {highlighted && <Badge className="px-1.5 py-0 text-[10px]">{t("Le plus choisi", "Most popular")}</Badge>}
                  </div>
                  <p className="mt-2">
                    <span className="text-muted-foreground text-xs">{t("dès", "from")} </span>
                    <span className="numeral font-serif text-3xl leading-none">{formatUsdCents(minPriceForTier(tier))}</span>
                  </p>
                  <p className="text-muted-foreground text-[11px]">{t(`pour ${BASE_GUESTS} invités`, `for ${BASE_GUESTS} guests`)}</p>
                  <ul className="mt-3 space-y-1.5 text-[13px] leading-snug">
                    {info.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="text-primary mt-0.5 size-3.5 shrink-0" />
                        <span>{td(lang, f)}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild size="sm" variant={highlighted ? "default" : "outline"} className="mt-auto w-full">
                    <Link href="/modeles">{t("Choisir un modèle", "Choose a template")}</Link>
                  </Button>
                </div>
              );
            })}
          </div>
          <div className="hidden gap-6 md:grid md:grid-cols-3">
            {TIERS.map((tier) => {
              const info = TIER_INFO[tier];
              const highlighted = tier === "standard";
              return (
                <Card key={tier} className={highlighted ? "border-primary shadow-none" : "shadow-none"}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="font-serif text-3xl">{td(lang, info.label)}</CardTitle>
                      {highlighted && <Badge>{t("Le plus choisi", "Most popular")}</Badge>}
                    </div>
                    <CardDescription>{td(lang, info.blurb)}</CardDescription>
                    <p className="pt-4">
                      <span className="text-muted-foreground mr-1.5 text-sm">{t("dès", "from")}</span>
                      <span className="numeral font-serif text-4xl sm:text-5xl">{formatUsdCents(minPriceForTier(tier))}</span>
                      <span className="text-muted-foreground ml-1.5 text-sm">{t(`pour ${BASE_GUESTS} invités`, `for ${BASE_GUESTS} guests`)}</span>
                    </p>
                  </CardHeader>
                  <CardContent>
                    <ul className="divide-y text-sm">
                      {info.features.map((f) => (
                        <li key={f} className="py-2.5">
                          {td(lang, f)}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter>
                    <Button asChild variant={highlighted ? "default" : "outline"} className="w-full">
                      <Link href="/modeles">{t("Choisir un modèle", "Choose a template")}</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          <div className="mt-6 lg:mt-16">
            <h3 className="font-serif text-lg md:text-3xl">{t("Prix par événement", "Price per event")}</h3>
            <p className="text-muted-foreground mt-1 mb-3 max-w-xl text-[13px] leading-snug md:mt-2 md:mb-6 md:text-sm">
              {t(`Prix pour ${BASE_GUESTS} invités. Chaque invité en plus s'ajoute au prix, au tarif indiqué dans la dernière colonne.`, `Price for ${BASE_GUESTS} guests. Each additional guest is added to the price, at the rate shown in the last column.`)}
            </p>
            <ul className="divide-y rounded-xl border md:hidden">
              {CATEGORIES.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{td(lang, c.label)}</p>
                    <p className="text-muted-foreground text-[10px]">{t(`+ ${formatUsdCents(c.extraGuestCents)} / invité en plus`, `+ ${formatUsdCents(c.extraGuestCents)} / additional guest`)}</p>
                  </div>
                  <dl className="grid shrink-0 grid-cols-3 gap-3 text-right text-[13px]">
                    {TIERS.map((tier) => (
                      <div key={tier}>
                        <dt className="text-muted-foreground text-[10px]">{td(lang, TIER_INFO[tier].label)}</dt>
                        <dd className="numeral">{formatUsdCents(c.prices[tier])}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
            <div className="hidden rounded-xl border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Événement", "Event")}</TableHead>
                    {TIERS.map((tier) => (
                      <TableHead key={tier} className="text-right">
                        {td(lang, TIER_INFO[tier].label)}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">{t("Par invité en plus", "Per additional guest")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {CATEGORIES.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{td(lang, c.label)}</TableCell>
                      {TIERS.map((tier) => (
                        <TableCell key={tier} className="numeral text-right">
                          {formatUsdCents(c.prices[tier])}
                        </TableCell>
                      ))}
                      <TableCell className="numeral text-muted-foreground text-right">{formatUsdCents(c.extraGuestCents)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-muted-foreground mt-3 text-xs md:mt-4 md:text-sm">
              {t(
                `Exemple : un mariage de 200 invités en formule Standard coûte ${formatUsdCents(priceUsdCents("mariage", "standard", 200))} (${formatUsdCents(getCategory("mariage")!.prices.standard)} + 150 invités en plus).`,
                `Example: a wedding with 200 guests on the Standard plan costs ${formatUsdCents(priceUsdCents("mariage", "standard", 200))} (${formatUsdCents(getCategory("mariage")!.prices.standard)} + 150 additional guests).`,
              )}
            </p>
          </div>
        </section>

        <Separator className="hidden md:block" />

        {/* Confiance */}
        <section className="mx-auto max-w-6xl px-5 py-6 lg:py-24">
          <ul className="bg-card divide-y rounded-2xl border md:hidden">
            {TRUST.map((b, i) => {
              const Icon = TRUST_ICONS[i];
              return (
                <li key={b.title} className="flex items-start gap-3 px-4 py-3">
                  <span className="bg-primary/15 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-sans text-[15px] leading-tight font-medium">{b.title}</h3>
                    <p className="text-muted-foreground mt-0.5 text-[13px] leading-snug">{b.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="hidden gap-8 md:grid md:grid-cols-3">
            {TRUST.map((b) => (
              <div key={b.title}>
                <h3 className="font-serif text-2xl">{b.title}</h3>
                <p className="text-muted-foreground mt-2 max-w-xs text-sm leading-relaxed">{b.text}</p>
              </div>
            ))}
          </div>
        </section>

        <Separator className="hidden md:block" />

        {/* FAQ */}
        <section id="faq" className="mx-auto grid max-w-6xl scroll-mt-20 gap-3 px-5 py-7 lg:grid-cols-[1fr_2fr] lg:gap-10 lg:py-28">
          <h2 className="text-xl md:text-5xl">{t("Questions fréquentes", "Frequently asked questions")}</h2>
          <Accordion type="single" collapsible className="bg-card rounded-2xl border px-4 md:border-0 md:border-t md:bg-transparent md:px-0">
            {FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger className="py-3 text-sm md:py-5 md:text-base">{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
