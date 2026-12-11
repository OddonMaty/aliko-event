import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CheckoutForm } from "@/components/checkout-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getCategory, isGuestLimit, isTier, priceUsdCents, TIER_INFO } from "@/lib/catalog";
import { toMinorAmount } from "@/lib/money";
import { loadCatalog } from "@/lib/settings";
import { getTemplate } from "@/lib/templates";
import { isSaspay } from "@/lib/saspay";
import { isTestPayments } from "@/lib/testmode";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Paiement", "Payment"), robots: { index: false } };
}

type Props = { searchParams: Promise<{ modele?: string; categorie?: string; palier?: string; invites?: string }> };

export default async function CheckoutPage({ searchParams }: Props) {
  const t = await getT();
  await loadCatalog();
  const sp = await searchParams;
  const template = sp.modele ? getTemplate(sp.modele) : undefined;
  const category = sp.categorie ? getCategory(sp.categorie) : undefined;
  if (!template || !category || !isTier(sp.palier) || !template.categories.includes(category.id)) notFound();

  const tier = sp.palier;
  const guestsParam = Number(sp.invites ?? 50);
  const guests = isGuestLimit(guestsParam) ? guestsParam : 50;
  const here = `/acheter?modele=${template.id}&categorie=${category.id}&palier=${tier}&invites=${guests}`;
  const user = await requireUser(here);

  const usdCents = priceUsdCents(category.id, tier, guests);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-6 md:py-12">
        <h1 className="mb-6 text-3xl font-semibold md:mb-8">{t("Finaliser votre achat", "Complete your purchase")}</h1>
        <CheckoutForm
          templateId={template.id}
          templateName={td(t.lang, template.name)}
          category={category.id}
          categoryLabel={td(t.lang, category.label)}
          tier={tier}
          tierLabel={td(t.lang, TIER_INFO[tier].label)}
          guests={guests}
          usd={toMinorAmount(usdCents, "USD")}
          cdf={toMinorAmount(usdCents, "CDF")}
          userName={user.name}
          testMode={isTestPayments()}
          saspay={isSaspay()}
        />
      </main>
      <SiteFooter />
    </>
  );
}
