"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import { useLang, useT } from "@/components/lang-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { BASE_GUESTS, guestExtraCents, TIERS, type Category, type GuestLimit, type Tier, type TierInfo } from "@/lib/catalog";
import { td } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export function PurchasePanel({
  templateId,
  categories,
  initialCategory,
  guestLimits,
  tiers,
}: {
  templateId: string;
  categories: Pick<Category, "id" | "label" | "prices" | "extraGuestCents">[];
  initialCategory: string;
  guestLimits: number[];
  tiers: Record<Tier, TierInfo>;
}) {
  const t = useT();
  const lang = useLang();
  const usd = (cents: number) => formatMoney(cents, "USD", lang);
  const [category, setCategory] = useState(initialCategory);
  const [tier, setTier] = useState<Tier>("standard");
  const [guests, setGuests] = useState<GuestLimit>(BASE_GUESTS);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelInView, setPanelInView] = useState(true);
  useEffect(() => {
    const el = panelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setPanelInView(entry.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const current = categories.find((c) => c.id === category) ?? categories[0];
  const extra = guestExtraCents(current.extraGuestCents, guests);
  const priceOf = (k: Tier) => current.prices[k] + extra;
  const price = priceOf(tier);

  const cheapest = Math.min(...TIERS.map(priceOf));

  return (
    <>
    <div ref={panelRef} className="scroll-mt-20">
    <Card>
      <CardHeader>
        <CardTitle>{t("Choisissez votre formule", "Choose your plan")}</CardTitle>
        <CardDescription>{t("Paiement unique, sans abonnement.", "One-time payment, no subscription.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {categories.length > 1 && (
          <div className="space-y-2">
            <Label htmlFor="cat">{t("Type d'événement", "Event type")}</Label>
            <NativeSelect id="cat" value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {td(lang, c.label)}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="guests">{t("Nombre d'invités", "Number of guests")}</Label>
          <NativeSelect id="guests" value={guests} onChange={(e) => setGuests(Number(e.target.value) as GuestLimit)}>
            {guestLimits.map((n) => (
              <option key={n} value={n}>
                {t(`Jusqu'à ${n} invités`, `Up to ${n} guests`)}
              </option>
            ))}
          </NativeSelect>
          <p className="text-muted-foreground text-xs">
            {extra > 0
              ? t(`Inclut ${usd(extra)} pour les invités au-delà de ${BASE_GUESTS}.`, `Includes ${usd(extra)} for guests beyond ${BASE_GUESTS}.`)
              : t(`${BASE_GUESTS} invités inclus. Au-delà : ${usd(current.extraGuestCents)} par invité en plus.`, `${BASE_GUESTS} guests included. Beyond that: ${usd(current.extraGuestCents)} per extra guest.`)}
          </p>
        </div>

        <div className="space-y-2" role="radiogroup" aria-label={t("Formule", "Plan")}>
          {TIERS.map((k) => {
            const info = tiers[k];
            const active = k === tier;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTier(k)}
                className={cn(
                  "w-full rounded-lg border p-4 text-left transition-colors",
                  active ? "border-primary bg-accent/40 ring-primary/40 ring-1" : "hover:bg-accent/20",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-medium">
                    {td(lang, info.label)}
                    {k === "standard" && <Badge variant="secondary">{t("Populaire", "Popular")}</Badge>}
                  </span>
                  <span className="text-primary font-heading text-lg font-semibold">{usd(priceOf(k))}</span>
                </div>
                <p className="text-muted-foreground mt-1 text-xs">{td(lang, info.blurb)}</p>
                {active && (
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {info.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="text-primary mt-0.5 size-4 shrink-0" />
                        {td(lang, f)}
                      </li>
                    ))}
                    {info.soon.map((f) => (
                      <li key={f} className="text-muted-foreground flex items-start gap-2">
                        <span className="mt-0.5 size-4 shrink-0 text-center text-xs">·</span>
                        {td(lang, f)} <Badge variant="outline">{t("bientôt", "soon")}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </button>
            );
          })}
        </div>

        <Button asChild size="lg" className="w-full">
          <Link href={`/acheter?modele=${templateId}&categorie=${current.id}&palier=${tier}&invites=${guests}`}>
            {t("Acheter ce design", "Buy this design")} · {usd(price)}
          </Link>
        </Button>
        <p className="text-muted-foreground text-center text-xs">
          {t("Mobile Money (M-Pesa, Airtel Money, Orange Money) ou carte bancaire. Vous personnalisez après l'achat.", "Mobile Money (M-Pesa, Airtel Money, Orange Money) or bank card. You customize after purchase.")}
        </p>
      </CardContent>
    </Card>
    </div>

    {/* Barre d'achat fixe (téléphone) : mène au choix de la formule */}
    <div
      className="above-tabbar bg-background/95 fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t px-4 pt-3 backdrop-blur transition-transform duration-300 lg:hidden"
      style={{
        paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))",
        transform: panelInView ? "translateY(100%)" : "translateY(0)",
      }}
      aria-hidden={panelInView}
    >
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground text-xs">{t("À partir de", "From")}</p>
        <p className="text-primary font-heading text-xl leading-none font-semibold">{usd(cheapest)}</p>
      </div>
      <Button
        type="button"
        size="lg"
        tabIndex={panelInView ? -1 : 0}
        onClick={() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
      >
        {t("Choisir ma formule", "Choose my plan")}
      </Button>
    </div>
    </>
  );
}
