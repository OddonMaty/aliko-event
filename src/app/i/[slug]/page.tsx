import { loadCatalog } from "@/lib/settings";
import { sampleUrl } from "@/lib/samples";
import type { Metadata } from "next";
import { cache } from "react";

import { Guestbook, type GuestbookMessage } from "@/components/guestbook";
import { GuestPass } from "@/components/guest-pass";
import { InvitationView } from "@/components/invitation/invitation-view";
import { InviteShortcut } from "@/components/invitation/shortcut";
import { ReportButton } from "@/components/report-button";
import { RsvpForm } from "@/components/rsvp-form";
import { TIER_INFO, type Tier } from "@/lib/catalog";
import { applySections, isAllowedImageUrl } from "@/lib/content";
import { q } from "@/lib/db";
import { findGuest } from "@/lib/guests";
import { parseStoredContent } from "@/lib/invitations";
import { LangProvider } from "@/components/lang-provider";
import Link from "next/link";

import { isLang, makeT } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import { getTemplate } from "@/lib/templates";
import { appUrl, formatDateFr } from "@/lib/utils";

// Page publique d'une invitation : jamais indexée par les moteurs de recherche.
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ g?: string; l?: string }> };

const load = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const rows = await q<{
    id: string; slug: string; template_id: string; tier: Tier; status: "published" | "suspended"; content: unknown; expires_at: Date | null;
  }>`SELECT id, slug, template_id, tier, status, content, expires_at
     FROM invitations WHERE slug = ${slug} AND status IN ('published','suspended')`;
  return rows[0] ?? null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const base: Metadata = { robots: { index: false, follow: false, nocache: true } };
  const inv = await load(slug).catch(() => null);
  if (!inv || inv.status !== "published") return { ...base, title: "Invitation" };
  const c = parseStoredContent(inv.content);
  // Langue de l'invitation choisie par l'organisateur, sinon celle du visiteur.
  const t = makeT(c.lang ?? (await getLang()));
  const found = c.photos.find(isAllowedImageUrl);
  const shown = found ? sampleUrl(found) : undefined;
  const image = shown?.startsWith("/") ? `${appUrl()}${shown}` : shown;
  return {
    ...base,
    title: c.title,
    description: c.eyebrow || c.subtitle || t("Vous êtes invité(e)", "You are invited"),
    openGraph: { title: c.title, description: c.eyebrow || c.subtitle || t("Vous êtes invité(e)", "You are invited"), ...(image ? { images: [image] } : {}) },
  };
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <div className="max-w-sm space-y-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground text-sm">{text}</p>
      </div>
    </main>
  );
}

export default async function InvitationPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { g, l } = await searchParams;
  const visitorLang = await getLang();
  const inv = await load(slug);
  // Langue de l'invitation choisie par l'organisateur, sinon celle du visiteur.
  // ?l=en / ?l=fr : l'invité change lui-même la langue de l'interface avec le bouton en haut à droite.
  const lang = (isLang(l) ? l : undefined) ?? (inv ? parseStoredContent(inv.content).lang : undefined) ?? visitorLang;
  const t = Object.assign(makeT(lang), { lang });

  if (!inv) return <Notice title={t("Invitation introuvable", "Invitation not found")} text={t("Ce lien n'est pas valide. Vérifiez-le auprès de la personne qui vous a invité(e).", "This link is not valid. Please check it with the person who invited you.")} />;
  if (inv.status === "suspended") {
    return <Notice title={t("Invitation indisponible", "Invitation unavailable")} text={t("Cette invitation a été suspendue. Si vous pensez qu'il s'agit d'une erreur, contactez l'organisateur.", "This invitation has been suspended. If you think this is a mistake, please contact the organizer.")} />;
  }
  if (inv.expires_at && new Date(inv.expires_at).getTime() < Date.now()) {
    return <Notice title={t("Invitation expirée", "Invitation expired")} text={t("Cet événement est terminé. Merci d'être passé(e) !", "This event is over. Thanks for stopping by!")} />;
  }

  const template = getTemplate(inv.template_id);
  if (!template) return <Notice title={t("Invitation indisponible", "Invitation unavailable")} text={t("Cette invitation n'est plus disponible.", "This invitation is no longer available.")} />;
  const settings = await loadCatalog();
  const content = applySections(parseStoredContent(inv.content), settings.sections, settings.drinks.max);

  // Invité identifié par son lien personnel (?g=...) : accueil nominatif, réponse liée, pass QR.
  const guestRow = await findGuest(inv.id, g).catch(() => null);
  const guest = guestRow && g ? { token: g, name: guestRow.name, partyType: guestRow.partyType } : undefined;
  let answered: "yes" | "no" | "maybe" | null = null;
  if (guestRow) {
    const r = await q<{ attendance: "yes" | "no" | "maybe" }>`SELECT attendance FROM rsvps WHERE guest_id = ${guestRow.id}`;
    answered = r[0]?.attendance ?? null;
  }

  let notes: GuestbookMessage[] = [];
  if (content.guestbookEnabled) {
    const rows = await q<{ id: string; name: string; message: string; created_at: Date }>`
      SELECT id, name, message, created_at FROM guestbook
      WHERE invitation_id = ${inv.id} AND hidden = false ORDER BY created_at DESC LIMIT 50`;
    notes = rows.map((m) => ({ ...m, created_at: new Date(m.created_at).toISOString() }));
  }

  // Raccourci flottant : répondre tant que ce n'est pas fait, sinon retrouver son pass d'entrée.
  const shortcut =
    content.rsvpEnabled && !answered ? { id: "rsvp", label: t("Répondre à l'invitation", "Reply to the invitation") } : guest ? { id: "pass", label: t("Mon pass d'entrée", "My entry pass") } : null;

  return (
    <LangProvider lang={t.lang}>
    <main className="relative min-h-dvh pb-24" style={{ background: template.palette.bg }}>
      <Link
        href={`?${new URLSearchParams({ ...(g ? { g } : {}), l: t.lang === "fr" ? "en" : "fr" }).toString()}`}
        replace
        scroll={false}
        aria-label={t("Voir l'invitation en anglais", "View the invitation in French")}
        className="absolute top-3 right-3 z-20 rounded-full px-3 py-1.5 text-xs font-medium backdrop-blur"
        style={{ background: "rgba(0,0,0,.45)", color: "#fff" }}
      >
        {t.lang === "fr" ? "EN" : "FR"}
      </Link>
      <div className="mx-auto max-w-xl">
        <InvitationView content={content} template={template} brand={!TIER_INFO[inv.tier].brandingFree} guestName={guest?.name} guestParty={guest?.partyType} lang={t.lang}>
          {content.rsvpEnabled && (
            <div id="rsvp" className="scroll-mt-4">
              <RsvpForm slug={inv.slug} template={template} deadline={content.rsvpDeadline || undefined} guest={guest} answered={answered} drinks={content.drinksEnabled ? content.drinks : []} />
            </div>
          )}
          {content.guestbookEnabled && <Guestbook slug={inv.slug} template={template} guest={guest} initial={notes} />}
          {guest && (
            <div id="pass" className="scroll-mt-4">
              <GuestPass lang={t.lang} token={guest.token} name={guest.name} date={formatDateFr(content.date, "full", t.lang)} template={template} />
            </div>
          )}
        </InvitationView>
        <ReportButton slug={inv.slug} color={template.palette.muted} />
        {shortcut && <InviteShortcut targetId={shortcut.id} label={shortcut.label} accent={template.palette.accent} bg={template.palette.bg} />}
      </div>
    </main>
    </LangProvider>
  );
}
