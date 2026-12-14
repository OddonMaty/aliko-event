"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, Eye, EyeOff, Loader2, Pencil, Plus, Save, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { CopyButton } from "@/components/copy-button";
import { GuestManager, type GuestItem } from "@/components/guest-manager";
import { useLang, useT } from "@/components/lang-provider";
import { InvitationView } from "@/components/invitation/invitation-view";
import { MusicUploader } from "@/components/music-uploader";
import { PhotoUploader } from "@/components/photo-uploader";
import { ShareButton } from "@/components/share-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { type Tier, type TierInfo } from "@/lib/catalog";
import type { InvitationContent } from "@/lib/content";
import { td, type T } from "@/lib/i18n";
import type { Template } from "@/lib/templates";
import { cn, formatDateFr } from "@/lib/utils";

export interface RsvpItem {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  attendance: "yes" | "no" | "maybe";
  party_size: number;
  drink: string | null;
  message: string | null;
  created_at: string;
}

export interface MessageItem {
  id: string;
  name: string;
  message: string;
  created_at: string;
}

interface Props {
  initialTab?: string;
  invitation: { id: string; slug: string; status: "draft" | "published" | "suspended" | "archived"; tier: Tier; guestLimit: number };
  template: Template;
  initialContent: InvitationContent;
  rsvps: RsvpItem[];
  guests: GuestItem[];
  messages: MessageItem[];
  baseUrl: string;
  tierInfo: TierInfo;
  drinkPresets: string[];
  drinkMax: number;
  sections: { guestbook: boolean; map: boolean; drinks: boolean };
}

const attOf = (t: T): Record<RsvpItem["attendance"], { label: string; variant: "success" | "destructive" | "secondary" }> => ({
  yes: { label: t("Présent", "Attending"), variant: "success" },
  no: { label: t("Absent", "Not attending"), variant: "destructive" },
  maybe: { label: t("Peut-être", "Maybe"), variant: "secondary" },
});

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
    </div>
  );
}

export function Editor({ initialTab, invitation, template, initialContent, rsvps, guests, messages, baseUrl, tierInfo, drinkPresets, drinkMax, sections }: Props) {
  const t = useT();
  const lang = useLang();
  const ATT = attOf(t);
  const router = useRouter();
  const [hiding, setHiding] = useState<string | null>(null);
  const [customDrink, setCustomDrink] = useState("");
  const info = tierInfo;
  const MAX_DRINKS = drinkMax;
  const [content, setContent] = useState<InvitationContent>(initialContent);
  const [slug, setSlug] = useState(invitation.slug);
  const [savedSlug, setSavedSlug] = useState(invitation.slug);
  const [status, setStatus] = useState(invitation.status);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [tab, setTab] = useState(initialTab ?? "contenu");
  const go = (value: string) => {
    setTab(value);
    window.scrollTo({ top: 0 });
  };

  // Sur téléphone, l'onglet actif reste visible dans la barre défilante.
  useEffect(() => {
    document.querySelector('[role="tab"][data-state="active"]')?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [tab]);

  const editable = status === "draft" || status === "published";
  const link = `${baseUrl}/i/${savedSlug}`;
  const set = <K extends keyof InvitationContent>(key: K, value: InvitationContent[K]) =>
    setContent((c) => ({ ...c, [key]: value }));

  async function save(silent = false): Promise<boolean> {
    setSaving(true);
    try {
      const res = await fetch(`/api/invitations/${invitation.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { ...content, program: content.program.filter((s) => s.label.trim() !== "") },
          slug: info.customSlug && slug !== savedSlug ? slug : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Enregistrement impossible", "Could not save"));
      setSavedSlug(data.slug);
      setSlug(data.slug);
      if (!silent) toast.success(t("Modifications enregistrées", "Changes saved"));
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Enregistrement impossible", "Could not save"));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function publish() {
    setPublishing(true);
    try {
      if (!(await save(true))) return;
      const res = await fetch(`/api/invitations/${invitation.id}/publish`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Publication impossible", "Could not publish"));
      setStatus("published");
      toast.success(t("Invitation publiée ! Partagez votre lien.", "Invitation published! Share your link."));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Publication impossible", "Could not publish"));
    } finally {
      setPublishing(false);
    }
  }

  async function hideMessage(messageId: string) {
    setHiding(messageId);
    try {
      const res = await fetch(`/api/invitations/${invitation.id}/guestbook?messageId=${messageId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(t("Action impossible", "Action failed"));
      toast.success(t("Message masqué", "Message hidden"));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Action impossible", "Action failed"));
    } finally {
      setHiding(null);
    }
  }

  const counts = {
    yes: rsvps.filter((r) => r.attendance === "yes").reduce((n, r) => n + r.party_size, 0),
    no: rsvps.filter((r) => r.attendance === "no").length,
    maybe: rsvps.filter((r) => r.attendance === "maybe").length,
  };

  const drinkCounts = Object.entries(
    rsvps
      .filter((r) => r.attendance !== "no" && r.drink)
      .reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.drink as string]: (acc[r.drink as string] ?? 0) + r.party_size }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const allDrinks = [...drinkPresets, ...content.drinks.filter((d) => !drinkPresets.includes(d))];
  const toggleDrink = (d: string) =>
    set("drinks", content.drinks.includes(d) ? content.drinks.filter((x) => x !== d) : [...content.drinks, d].slice(0, MAX_DRINKS));
  const addCustomDrink = () => {
    const d = customDrink.trim().slice(0, 30);
    if (d && !content.drinks.some((x) => x.toLowerCase() === d.toLowerCase())) set("drinks", [...content.drinks, d].slice(0, MAX_DRINKS));
    setCustomDrink("");
  };

  const preview = <InvitationView content={content} template={template} brand={!info.brandingFree} embedded lang={content.lang ?? lang} />;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${t("Vous êtes invité(e)", "You are invited")}: ${content.title}\n${link}`)}`;

  return (
    <div className="grid gap-8 pb-40 md:pb-0 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge variant={status === "published" ? "success" : status === "suspended" ? "destructive" : "secondary"}>
              {status === "published" ? t("Publiée", "Published") : status === "draft" ? t("Brouillon", "Draft") : status === "suspended" ? t("Suspendue", "Suspended") : t("Archivée", "Archived")}
            </Badge>
            <Badge variant="outline">{td(lang, info.label)}</Badge>
          </div>
          {editable && (
            <div className="hidden gap-2 md:flex">
              <Button variant="outline" onClick={() => save()} disabled={saving || publishing}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />} {t("Enregistrer", "Save")}
              </Button>
              {status === "draft" && (
                <Button onClick={publish} disabled={saving || publishing}>
                  {publishing ? <Loader2 className="animate-spin" /> : <Send />} {t("Publier", "Publish")}
                </Button>
              )}
            </div>
          )}
        </div>

        {status === "suspended" && (
          <Card className="border-destructive/50">
            <CardContent className="text-sm">
              {t("Cette invitation a été suspendue suite à un signalement. Contactez le support pour plus d'informations.", "This invitation was suspended following a report. Contact support for more information.")}
            </CardContent>
          </Card>
        )}

        <Tabs value={tab} onValueChange={go}>
          <TabsList className="no-scrollbar border-border/60 sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 w-full justify-start overflow-x-auto border md:static">
            <TabsTrigger value="contenu">{t("Contenu", "Content")}</TabsTrigger>
            <TabsTrigger value="photos">{t("Photos", "Photos")}</TabsTrigger>
            <TabsTrigger value="partage">{t("Partage", "Sharing")}</TabsTrigger>
            <TabsTrigger value="invites">{t("Invités", "Guests")} ({guests.length})</TabsTrigger>
            <TabsTrigger value="reponses">{t("Réponses", "RSVPs")} ({rsvps.length})</TabsTrigger>
            <TabsTrigger value="apercu" className="lg:hidden">{t("Aperçu", "Preview")}</TabsTrigger>
          </TabsList>

          {/* CONTENU */}
          <TabsContent value="contenu">
            <fieldset disabled={!editable} className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("L'événement", "The event")}</CardTitle>
                  <CardDescription>{t("Ces informations s'affichent en haut de votre invitation.", "This information appears at the top of your invitation.")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Field
                    id="invlang"
                    label={t("Langue de l'invitation", "Invitation language")}
                    hint={t("Les mots de l'invitation (Programme, Lieu, Confirmer…) s'affichent dans cette langue pour vos invités. Vos propres textes ne sont pas traduits.", "The words on the invitation (Program, Venue, Confirm…) appear in this language for your guests. Your own texts are not translated.")}
                  >
                    <div className="flex gap-2" role="group" aria-label={t("Langue de l'invitation", "Invitation language")}>
                      {(["fr", "en", "sw"] as const).map((l) => (
                        <Button key={l} type="button" size="sm" variant={(content.lang ?? lang) === l ? "default" : "outline"} onClick={() => set("lang", l)}>
                          {l === "fr" ? "Français" : l === "en" ? "English" : "Kiswahili"}
                        </Button>
                      ))}
                    </div>
                  </Field>
                  <Field id="eyebrow" label={t("Phrase d'accroche", "Tagline")}>
                    <Input id="eyebrow" value={content.eyebrow} maxLength={80} onChange={(e) => set("eyebrow", e.target.value)} />
                  </Field>
                  <Field id="title" label={t("Titre", "Title")} hint={t("Par exemple : « Jean & Marie »", "For example: “John & Mary”")}>
                    <Input id="title" value={content.title} maxLength={80} onChange={(e) => set("title", e.target.value)} />
                  </Field>
                  <Field id="subtitle" label={t("Sous-titre", "Subtitle")}>
                    <Input id="subtitle" value={content.subtitle} maxLength={120} onChange={(e) => set("subtitle", e.target.value)} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="date" label={t("Date", "Date")}>
                      <Input id="date" type="date" value={content.date} onChange={(e) => set("date", e.target.value)} />
                    </Field>
                    <Field id="time" label={t("Heure", "Time")}>
                      <Input id="time" type="time" value={content.time} onChange={(e) => set("time", e.target.value)} />
                    </Field>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("Lieu et détails", "Venue and details")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Field id="venue" label={t("Nom du lieu", "Venue name")}>
                    <Input id="venue" value={content.venueName} maxLength={100} onChange={(e) => set("venueName", e.target.value)} />
                  </Field>
                  <Field id="address" label={t("Adresse", "Address")}>
                    <Input id="address" value={content.address} maxLength={200} onChange={(e) => set("address", e.target.value)} />
                  </Field>
                  <Field id="map" label={t("Lien de la carte (optionnel)", "Map link (optional)")} hint={t("Google Maps, OpenStreetMap ou Waze uniquement.", "Google Maps, OpenStreetMap or Waze only.")}>
                    <Input id="map" type="url" value={content.mapUrl} maxLength={400} placeholder="https://maps.app.goo.gl/…" onChange={(e) => set("mapUrl", e.target.value)} />
                  </Field>
                  {sections.map && (
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={content.showMap}
                      onChange={(e) => set("showMap", e.target.checked)}
                    />
                    {t("Afficher la carte du lieu dans l'invitation (d'après le nom et l'adresse)", "Show the venue map in the invitation (based on the name and address)")}
                  </label>
                  )}
                  <Field id="message" label={t("Message", "Message")}>
                    <Textarea id="message" rows={4} value={content.message} maxLength={600} onChange={(e) => set("message", e.target.value)} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="dress" label={t("Code vestimentaire", "Dress code")}>
                      <Input id="dress" value={content.dressCode} maxLength={80} onChange={(e) => set("dressCode", e.target.value)} />
                    </Field>
                    <Field id="contact" label={t("Téléphone de contact", "Contact phone")}>
                      <Input id="contact" type="tel" value={content.contactPhone} maxLength={30} onChange={(e) => set("contactPhone", e.target.value)} />
                    </Field>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("Programme", "Program")}</CardTitle>
                  <CardDescription>
                    {info.maxProgram > 0 ? t("Les grandes étapes de la journée.", "The key moments of the day.") : t("Disponible à partir de la formule Standard.", "Available from the Standard plan.")}
                  </CardDescription>
                </CardHeader>
                {info.maxProgram > 0 && (
                  <CardContent className="space-y-3">
                    {content.program.map((step, i) => (
                      <div key={i} className="grid grid-cols-[6.75rem_minmax(0,1fr)_auto] gap-2">
                        <Input
                          type="time"
                          value={step.time}
                          aria-label={t("Heure", "Time")}
                          onChange={(e) => set("program", content.program.map((s, j) => (j === i ? { ...s, time: e.target.value } : s)))}
                        />
                        <Input
                          value={step.label}
                          maxLength={80}
                          aria-label={t("Étape", "Step")}
                          placeholder={t("Ex. Cérémonie religieuse", "E.g. Religious ceremony")}
                          onChange={(e) => set("program", content.program.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)))}
                        />
                        <Button type="button" variant="ghost" size="icon" aria-label={t("Supprimer", "Delete")} onClick={() => set("program", content.program.filter((_, j) => j !== i))}>
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={content.program.length >= info.maxProgram}
                      onClick={() => set("program", [...content.program, { time: "", label: "" }])}
                    >
                      <Plus /> {t("Ajouter une étape", "Add a step")}
                    </Button>
                  </CardContent>
                )}
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("Confirmation de présence", "RSVP")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={content.rsvpEnabled}
                      onChange={(e) => set("rsvpEnabled", e.target.checked)}
                    />
                    {t("Permettre à mes invités de confirmer leur présence", "Let my guests confirm their attendance")}
                  </label>
                  {sections.guestbook && (
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={content.guestbookEnabled}
                      onChange={(e) => set("guestbookEnabled", e.target.checked)}
                    />
                    {t("Afficher les « mots doux » (messages publics de mes invités)", "Show the guestbook (public messages from my guests)")}
                  </label>
                  )}
                  {content.rsvpEnabled && (
                    <Field id="deadline" label={t("Date limite de réponse (optionnel)", "RSVP deadline (optional)")}>
                      <Input id="deadline" type="date" value={content.rsvpDeadline} onChange={(e) => set("rsvpDeadline", e.target.value)} />
                    </Field>
                  )}
                </CardContent>
              </Card>

              {sections.drinks && (
              <Card>
                <CardHeader>
                  <CardTitle>{t("Boissons", "Drinks")}</CardTitle>
                  <CardDescription>
                    {t("Vos invités choisissent leur boisson en confirmant leur présence. Vous voyez le total par boisson dans « Réponses ».", "Your guests choose their drink when they RSVP. You can see the total per drink in “RSVPs”.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={content.drinksEnabled}
                      onChange={(e) => set("drinksEnabled", e.target.checked)}
                    />
                    {t("Proposer un choix de boissons à mes invités", "Offer my guests a choice of drinks")}
                  </label>
                  {content.drinksEnabled && (
                    <>
                      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Boissons proposées", "Drinks offered")}>
                        {allDrinks.map((d) => {
                          const on = content.drinks.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              aria-pressed={on}
                              onClick={() => toggleDrink(d)}
                              className={cn(
                                "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors",
                                on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent/40",
                              )}
                            >
                              {on && <Check className="size-3.5" />}
                              {td(lang, d)}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={customDrink}
                          maxLength={30}
                          placeholder={t("Une autre boisson (ex. Jus de tamarin)", "Another drink (e.g. Tamarind juice)")}
                          aria-label={t("Ajouter une boisson", "Add a drink")}
                          onChange={(e) => setCustomDrink(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomDrink();
                            }
                          }}
                        />
                        <Button type="button" variant="outline" onClick={addCustomDrink} disabled={!customDrink.trim()}>
                          <Plus /> {t("Ajouter", "Add")}
                        </Button>
                      </div>
                      <p className="text-muted-foreground text-xs">
                        {content.drinks.length} {t("boisson(s) proposée(s),", "drink(s) offered,")} {MAX_DRINKS} {t("au maximum.", "maximum.")}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
              )}
            </fieldset>
          </TabsContent>

          {/* PHOTOS */}
          <TabsContent value="photos">
            <Card>
              <CardHeader>
                <CardTitle>{t("Photos", "Photos")}</CardTitle>
                <CardDescription>{t(`Votre formule ${td(lang, info.label)} autorise ${info.maxPhotos} photo(s).`, `Your ${td(lang, info.label)} plan allows ${info.maxPhotos} photo(s).`)}</CardDescription>
              </CardHeader>
              <CardContent>
                <PhotoUploader
                  invitationId={invitation.id}
                  photos={content.photos}
                  max={info.maxPhotos}
                  onChange={(p) => set("photos", p)}
                />
                <p className="text-muted-foreground mt-4 text-xs">{t("N'oubliez pas d'enregistrer après avoir ajouté ou retiré des photos.", "Don't forget to save after adding or removing photos.")}</p>
              </CardContent>
            </Card>
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>{t("Musique d'ambiance", "Background music")}</CardTitle>
                <CardDescription>
                  {info.music
                    ? t("Une musique qui accompagne l'ouverture de l'invitation.", "A track that plays when the invitation is opened.")
                    : t("Disponible avec la formule Premium.", "Available with the Premium plan.")}
                </CardDescription>
              </CardHeader>
              {info.music && (
                <CardContent>
                  <MusicUploader invitationId={invitation.id} music={content.music} onChange={(u) => set("music", u)} />
                </CardContent>
              )}
            </Card>
          </TabsContent>

          {/* PARTAGE */}
          <TabsContent value="partage" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>{t("Lien de votre invitation", "Your invitation link")}</CardTitle>
                <CardDescription>
                  {status === "published"
                    ? t("Envoyez ce lien uniquement aux personnes que vous invitez.", "Only send this link to the people you invite.")
                    : t("Le lien sera actif une fois l'invitation publiée.", "The link will be active once the invitation is published.")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-muted flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm">
                  <span className="truncate">{link}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton value={link} />
                  <ShareButton title={content.title} text={`${t("Vous êtes invité(e)", "You are invited")}: ${content.title}`} url={link} />
                  <Button asChild variant="outline" size="sm">
                    <a href={whatsapp} target="_blank" rel="noopener noreferrer">{t("Partager sur WhatsApp", "Share on WhatsApp")}</a>
                  </Button>
                  {status === "draft" && (
                    <Button size="sm" onClick={publish} disabled={publishing || saving}>
                      <Send /> {t("Publier maintenant", "Publish now")}
                    </Button>
                  )}
                </div>
                {info.customSlug && editable && (
                  <Field id="slug" label={t("Lien personnalisé (Premium)", "Custom link (Premium)")} hint={t("3 à 40 caractères : lettres minuscules, chiffres et tirets.", "3 to 40 characters: lowercase letters, numbers and hyphens.")}>
                    <div className="flex gap-2">
                      <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} />
                      <Button type="button" variant="outline" onClick={() => save()} disabled={saving || slug === savedSlug}>
                        {t("Appliquer", "Apply")}
                      </Button>
                    </div>
                  </Field>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("QR code", "QR code")}</CardTitle>
                <CardDescription>{t("À imprimer sur un carton ou à partager. Il mène à votre invitation.", "Print it on a card or share it. It leads to your invitation.")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/invitations/${invitation.id}/qr?format=svg&v=${savedSlug}`}
                  alt={t("QR code de l'invitation", "Invitation QR code")}
                  className="size-40 rounded-md border bg-white p-1"
                />
                <div className="flex flex-col gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/invitations/${invitation.id}/qr?format=png&download=1`}><Download /> {t("Télécharger PNG", "Download PNG")}</a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/invitations/${invitation.id}/qr?format=svg&download=1`}><Download /> {t("Télécharger SVG", "Download SVG")}</a>
                  </Button>
                  {info.soon.length > 0 && <p className="text-muted-foreground text-xs">{t("Bientôt", "Coming soon")}: {info.soon.map((x) => td(lang, x)).join(", ").toLowerCase()}.</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* INVITÉS */}
          <TabsContent value="invites">
            <GuestManager
              invitationId={invitation.id}
              slug={savedSlug}
              title={content.title}
              baseUrl={baseUrl}
              published={status === "published"}
              cap={invitation.guestLimit}
              scannerHref={`/tableau-de-bord/${invitation.id}/scanner`}
              guests={guests}
            />
          </TabsContent>

          {/* RÉPONSES */}
          <TabsContent value="reponses">
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <CardTitle>{t("Réponses de vos invités", "Your guests' RSVPs")}</CardTitle>
                  <CardDescription>
                    {counts.yes} {t("personne(s) présente(s)", "person(s) attending")} · {counts.no} {t("absent(s)", "not attending")} · {counts.maybe} {t("peut-être", "maybe")}
                  </CardDescription>
                </div>
                {info.csv ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/invitations/${invitation.id}/export`}><Download /> {t("Exporter", "Export")}</a>
                  </Button>
                ) : (
                  <Badge variant="outline">{t("Export : formule Standard", "Export: Standard plan")}</Badge>
                )}
              </CardHeader>
              <CardContent>
                {drinkCounts.length > 0 && (
                  <div className="mb-4 rounded-lg border p-4">
                    <p className="mb-2 text-sm font-medium">{t("Boissons demandées (par personne)", "Drinks requested (per person)")}</p>
                    <ul className="flex flex-wrap gap-2 text-sm">
                      {drinkCounts.map(([d, n]) => (
                        <li key={d}>
                          <Badge variant="secondary">
                            {td(lang, d)} · {n}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {rsvps.length === 0 ? (
                  <p className="text-muted-foreground py-6 text-center text-sm">{t("Aucune réponse pour le moment.", "No replies yet.")}</p>
                ) : (
                  <ul className="divide-y">
                    {rsvps.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                        <div>
                          <p className="font-medium">
                            {r.name} {r.party_size > 1 && <span className="text-muted-foreground">(+{r.party_size - 1})</span>}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {[r.phone, r.email].filter(Boolean).join(" · ")}
                            {(r.phone || r.email) && " · "}
                            {formatDateFr(r.created_at.slice(0, 10), "long", lang)}
                          </p>
                          {r.drink && <p className="text-muted-foreground text-xs">{t("Boisson", "Drink")}: {td(lang, r.drink)}</p>}
                          {r.message && <p className="mt-1 italic">« {r.message} »</p>}
                        </div>
                        <Badge variant={ATT[r.attendance].variant}>{ATT[r.attendance].label}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            {messages.length > 0 && (
              <Card className="mt-6">
                <CardHeader>
                  <CardTitle>{t("Mots doux", "Guestbook")} ({messages.length})</CardTitle>
                  <CardDescription>{t("Messages publics laissés par vos invités. Vous pouvez en masquer.", "Public messages left by your guests. You can hide any of them.")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {messages.map((m) => (
                      <li key={m.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="italic">« {m.message} »</p>
                          <p className="text-muted-foreground mt-1 text-xs">{m.name}</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => hideMessage(m.id)}
                          disabled={hiding === m.id}
                        >
                          {hiding === m.id ? <Loader2 className="animate-spin" /> : <EyeOff />} {t("Masquer", "Hide")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="apercu" className="lg:hidden">
            <div className="mx-auto max-w-md overflow-hidden rounded-2xl border shadow-lg">{preview}</div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Barre d'actions du bas (téléphone) */}
      {editable && (
        <div
          className="above-tabbar bg-background/95 fixed inset-x-0 bottom-0 z-30 border-t px-3 py-3 backdrop-blur md:hidden"
        >
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="lg" onClick={() => go(tab === "apercu" ? "contenu" : "apercu")}>
              {tab === "apercu" ? <Pencil /> : <Eye />} {tab === "apercu" ? t("Modifier", "Edit") : t("Aperçu", "Preview")}
            </Button>
            <Button type="button" variant={status === "draft" ? "outline" : "default"} size="lg" className="flex-1" onClick={() => save()} disabled={saving || publishing}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} {t("Enregistrer", "Save")}
            </Button>
            {status === "draft" && (
              <Button type="button" size="lg" className="flex-1" onClick={publish} disabled={saving || publishing}>
                {publishing ? <Loader2 className="animate-spin" /> : <Send />} {t("Publier", "Publish")}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Aperçu en direct (grand écran) */}
      <aside className="hidden lg:block">
        <div className="sticky top-24">
          <p className="text-muted-foreground mb-3 text-center text-xs tracking-widest uppercase">{t("Aperçu en direct", "Live preview")}</p>
          <div className="max-h-[calc(100vh-8rem)] overflow-y-auto rounded-2xl border shadow-lg">{preview}</div>
        </div>
      </aside>
    </div>
  );
}
