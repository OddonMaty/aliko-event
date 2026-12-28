import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LangProvider } from "@/components/lang-provider";
import { InvitationView } from "@/components/invitation/invitation-view";
import { getCurrentUser } from "@/lib/auth";
import { TIER_INFO } from "@/lib/catalog";
import { applySections } from "@/lib/content";
import { getOwnedInvitation, isUuid, parseStoredContent } from "@/lib/invitations";
import { getLang } from "@/lib/i18n-server";
import { loadCatalog } from "@/lib/settings";
import { getTemplate } from "@/lib/templates";

export const metadata: Metadata = { title: "Aperçu", robots: { index: false, follow: false, nocache: true } };
export const dynamic = "force-dynamic";

// Aperçu de l'invitation pour son propriétaire (ouvert dans l'app via /m/open) : exactement ce que verront les invités (même rendu que /i/[slug]), sans le formulaire de réponse.
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user || !isUuid(id)) notFound();
  const inv = await getOwnedInvitation(id, user.id).catch(() => null);
  if (!inv) notFound();
  const template = getTemplate(inv.template_id);
  if (!template) notFound();
  const settings = await loadCatalog();
  const content = applySections(parseStoredContent(inv.content), settings.sections, settings.drinks.max);
  const lang = content.lang ?? (await getLang());
  return (
    <LangProvider lang={lang}>
      <InvitationView content={content} template={template} brand={!TIER_INFO[inv.tier].brandingFree} lang={lang} />
    </LangProvider>
  );
}
