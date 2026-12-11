"use client";

import Link from "next/link";
import { useState } from "react";
import { CreditCard, FlaskConical, Loader2, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLang, useT } from "@/components/lang-provider";
import { Separator } from "@/components/ui/separator";
import { formatMoney, type Currency } from "@/lib/money";
import { cn } from "@/lib/utils";

interface Props {
  templateId: string;
  templateName: string;
  category: string;
  categoryLabel: string;
  tier: string;
  tierLabel: string;
  guests: number;
  usd: number;
  cdf: number;
  userName: string;
  testMode?: boolean;
  saspay?: boolean;
}

export function CheckoutForm(p: Props) {
  const t = useT();
  const lang = useLang();
  const [method, setMethod] = useState<"mobile" | "card" | "test">(p.testMode ? "test" : p.saspay ? "card" : "mobile");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState(false);

  const amount = currency === "USD" ? p.usd : p.cdf;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: p.templateId, category: p.category, tier: p.tier, guests: p.guests, method, currency, phone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Paiement impossible", "Payment failed"));
      window.location.href = data.redirectUrl ?? data.next;
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Paiement impossible", "Payment failed"));
      setLoading(false);
    }
  }

  const choice = (active: boolean) =>
    cn("min-h-12 flex-1 rounded-lg border p-3 text-sm font-medium transition-colors active:scale-[0.98]", active ? "border-primary bg-accent/40 ring-primary/40 ring-1" : "hover:bg-accent/20");

  return (
    <form onSubmit={pay} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("Récapitulatif", "Summary")}</CardTitle>
          <CardDescription>{t(`Bonjour ${p.userName}, vérifiez votre commande.`, `Hello ${p.userName}, please review your order.`)}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">{t("Design", "Design")}</span><span>{p.templateName}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">{t("Événement", "Event")}</span><span>{p.categoryLabel}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">{t("Formule", "Plan")}</span><span>{p.tierLabel}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">{t("Invités", "Guests")}</span><span>{t("Jusqu'à", "Up to")} {p.guests}</span></div>
          <Separator />
          <div className="flex justify-between text-base font-semibold">
            <span>{t("Total", "Total")}</span>
            <span className="text-primary">{formatMoney(amount, currency, lang)}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Paiement", "Payment")}</CardTitle>
          <CardDescription>{p.testMode ? t("Mode test : aucun paiement réel ne sera effectué.", "Test mode: no real payment will be made.") : t("Sécurisé par FlexPay. Vous personnalisez votre invitation juste après.", "Secured by FlexPay. You customize your invitation right after.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>{t("Devise", "Currency")}</Label>
            <div className="flex gap-2">
              <button type="button" className={choice(currency === "USD")} onClick={() => setCurrency("USD")}>
                {t("Dollars (USD)", "Dollars (USD)")} · {formatMoney(p.usd, "USD", lang)}
              </button>
              <button type="button" className={choice(currency === "CDF")} onClick={() => setCurrency("CDF")}>
                {t("Francs (CDF)", "Congolese francs (CDF)")} · {formatMoney(p.cdf, "CDF", lang)}
              </button>
            </div>
          </div>

          {p.testMode ? (
            <div className="bg-accent/30 flex items-start gap-3 rounded-lg border p-3 text-sm">
              <FlaskConical className="text-primary mt-0.5 size-4 shrink-0" />
              <p>{t("Vous allez accéder à un écran de paiement simulé. Vous choisirez vous-même le résultat (réussi ou échoué).", "You are about to open a simulated payment screen. You will choose the outcome yourself (successful or failed).")}</p>
            </div>
          ) : p.saspay ? (
            <p className="text-muted-foreground text-sm">{t("Vous serez redirigé vers la page de paiement sécurisée pour choisir votre réseau (M-Pesa, Airtel Money, Orange Money, Afrimoney…) et confirmer sur votre téléphone.", "You will be redirected to the secure payment page to choose your network (M-Pesa, Airtel Money, Orange Money, Afrimoney…) and confirm on your phone.")}</p>
          ) : (
            <>
          <div className="space-y-2">
            <Label>{t("Moyen de paiement", "Payment method")}</Label>
            <div className="flex gap-2">
              <button type="button" className={choice(method === "mobile")} onClick={() => setMethod("mobile")}>
                <Smartphone className="mr-2 inline size-4" /> Mobile Money
              </button>
              <button type="button" className={choice(method === "card")} onClick={() => setMethod("card")}>
                <CreditCard className="mr-2 inline size-4" /> {t("Carte bancaire", "Bank card")}
              </button>
            </div>
          </div>

          {method === "mobile" ? (
            <div className="space-y-2">
              <Label htmlFor="phone">{t("Numéro Mobile Money", "Mobile Money number")}</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                placeholder="0990000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
              <p className="text-muted-foreground text-xs">
                {t("Vous recevrez une demande de confirmation sur ce numéro (M-Pesa, Airtel Money, Orange Money).", "You will receive a confirmation request on this number (M-Pesa, Airtel Money, Orange Money).")}
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">{t("Vous serez redirigé vers la page de paiement sécurisée pour saisir votre carte.", "You will be redirected to the secure payment page to enter your card details.")}</p>
          )}

            </>
          )}

          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="accent-primary mt-0.5 size-4 shrink-0"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              required
            />
            <span>
              {t("J'ai lu et j'accepte les", "I have read and accept the")}{" "}
              <Link href="/cgu" target="_blank" className="text-primary underline-offset-4 hover:underline">
                {t("conditions d'utilisation", "terms of use")}
              </Link>{" "}
              {t("et la", "and the")}{" "}
              <Link href="/remboursement" target="_blank" className="text-primary underline-offset-4 hover:underline">
                {t("politique de remboursement", "refund policy")}
              </Link>
              .
            </span>
          </label>
          <Button type="submit" size="lg" className="above-tabbar-sticky sticky bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-10 w-full shadow-lg md:static md:shadow-none" disabled={loading || !accepted}>
            {loading && <Loader2 className="animate-spin" />}
            {p.testMode ? t("Continuer vers le paiement simulé", "Continue to simulated payment") : t(`Payer ${formatMoney(amount, currency, lang)}`, `Pay ${formatMoney(amount, currency, lang)}`)}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
