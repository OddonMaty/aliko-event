"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";

import { useT } from "@/components/lang-provider";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

type Kind = "question" | "hotel" | "transport" | "organizer" | "other";

/** Formulaire de contact : questions et candidatures de partenaires (hôtels, compagnies, organisateurs). */
export function ContactForm({ initialKind = "question" }: { initialKind?: Kind }) {
  const t = useT();
  const [kind, setKind] = useState<Kind>(initialKind);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const partner = kind === "hotel" || kind === "transport" || kind === "organizer";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, string> = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
    payload.kind = kind;
    payload.turnstile = token;
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Une erreur est survenue", "Something went wrong"));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Une erreur est survenue", "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div role="status" className="bg-card flex flex-col items-center gap-3 rounded-2xl border p-10 text-center">
        <CheckCircle2 className="text-primary size-10" aria-hidden />
        <h2 className="text-xl font-semibold">{t("Message envoyé", "Message sent")}</h2>
        <p className="text-muted-foreground max-w-sm text-sm">{t("Merci. Nous lisons votre message et nous vous répondons à l'adresse ou au numéro indiqué.", "Thank you. We are reading your message and will reply at the address or number you gave.")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="bg-card space-y-5 rounded-2xl border p-4 sm:p-6 md:p-8" noValidate={false}>
      <div className="space-y-2">
        <Label htmlFor="kind">{t("Votre demande", "Your request")}</Label>
        <NativeSelect id="kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          <option value="question">{t("Une question", "A question")}</option>
          <option value="hotel">{t("Je gère un hôtel", "I run a hotel")}</option>
          <option value="transport">{t("Je gère une compagnie de transport", "I run a transport company")}</option>
          <option value="organizer">{t("J'organise des événements ou des formations", "I organize events or training")}</option>
          <option value="other">{t("Autre", "Other")}</option>
        </NativeSelect>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">{t("Votre nom", "Your name")}</Label>
          <Input id="name" name="name" required minLength={2} maxLength={80} autoComplete="name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact">{t("E-mail ou numéro WhatsApp", "Email or WhatsApp number")}</Label>
          <Input id="contact" name="contact" required minLength={5} maxLength={120} autoComplete="email" />
        </div>
      </div>
      {partner && (
        <div className="space-y-2">
          <Label htmlFor="organization">{kind === "hotel" ? t("Nom de l'hôtel et ville", "Hotel name and city") : kind === "transport" ? t("Nom de la compagnie", "Company name") : t("Nom de l'organisation", "Organization name")}</Label>
          <Input id="organization" name="organization" maxLength={120} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="message">{t("Votre message", "Your message")}</Label>
        <Textarea id="message" name="message" required minLength={10} maxLength={2000} rows={6} />
      </div>
      {/* Piège anti-robots : invisible pour les personnes, rempli par les robots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Turnstile onToken={setToken} />
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      <Button type="submit" disabled={loading} className="w-full sm:w-auto">
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {t("Envoyer le message", "Send the message")}
      </Button>
    </form>
  );
}
