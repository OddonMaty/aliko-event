import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { ConfirmButton } from "@/components/confirm-button";
import { LogoutButton } from "@/components/logout-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getCategory, TIER_INFO, type Tier } from "@/lib/catalog";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { td, type T } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { lastOnlineDay, parseStoredContent } from "@/lib/invitations";
import { getTemplate } from "@/lib/templates";
import { formatDateFr } from "@/lib/utils";
import { deleteMyInvitation } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Mes invitations", "My invitations"), robots: { index: false } };
}

const statusOf = (t: T): Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" | "success" }> => ({
  unpaid: { label: t("Brouillon non payé", "Unpaid draft"), variant: "outline" },
  awaiting_payment: { label: t("Paiement en attente", "Payment pending"), variant: "outline" },
  draft: { label: t("Brouillon", "Draft"), variant: "secondary" },
  published: { label: t("Publiée", "Published"), variant: "success" },
  suspended: { label: t("Suspendue", "Suspended"), variant: "destructive" },
  archived: { label: t("Archivée", "Archived"), variant: "outline" },
});

export default async function DashboardPage() {
  const t = await getT();
  const grace = (await getSettings()).retention.graceDays;
  const STATUS = statusOf(t);
  const user = await requireUser("/tableau-de-bord");
  const rows = await q<{
    id: string; slug: string; template_id: string; category: string; tier: Tier; status: string; content: unknown;
    order_id: string; rsvp_count: number;
  }>`
    SELECT i.id, i.slug, i.template_id, i.category, i.tier, i.status, i.content, i.order_id,
           (SELECT count(*)::int FROM rsvps r WHERE r.invitation_id = i.id) AS rsvp_count
    FROM invitations i WHERE i.user_id = ${user.id} ORDER BY i.created_at DESC`;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-6 md:py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{t("Mes invitations", "My invitations")}</h1>
            <p className="text-muted-foreground mt-1 text-sm">{t("Bonjour", "Hello")} {user.name}.</p>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            {user.role === "admin" && (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin">{t("Administration", "Administration")}</Link>
              </Button>
            )}
            <Button asChild>
              <Link href="/modeles">
                <Plus /> {t("Nouvelle invitation", "New invitation")}
              </Link>
            </Button>
            <LogoutButton />
          </div>
        </div>

        {/* Bouton d'action flottant (téléphone) */}
        <Button asChild size="lg" className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 h-14 rounded-full px-5 shadow-lg md:hidden">
          <Link href="/modeles">
            <Plus /> {t("Nouvelle invitation", "New invitation")}
          </Link>
        </Button>

        {rows.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center">
              <p className="mb-4 font-heading text-xl">{t("Vous n'avez pas encore d'invitation.", "You don't have any invitations yet.")}</p>
              <Button asChild>
                <Link href="/modeles">{t("Choisir un design", "Choose a design")}</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => {
              const content = parseStoredContent(r.content);
              const st = STATUS[r.status] ?? STATUS.draft;
              const href = r.status === "awaiting_payment" ? `/acheter/retour?order=${r.order_id}` : `/tableau-de-bord/${r.id}`;
              return (
                <Card key={r.id} className="py-4">
                  <CardContent className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-heading text-lg font-semibold">{content.title}</p>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </div>
                      <p className="text-muted-foreground text-sm">
                        {td(t.lang, getCategory(r.category)?.label ?? "")} · {td(t.lang, getTemplate(r.template_id)?.name ?? "")} · {td(t.lang, TIER_INFO[r.tier].label)}
                        {content.date ? ` · ${formatDateFr(content.date, "long", t.lang)}` : ""}
                      </p>
                      {r.status !== "awaiting_payment" && (
                        <p className="text-muted-foreground text-xs">
                          {r.rsvp_count} {t("réponse(s)", "RSVP(s)")}
                          {content.date && lastOnlineDay(content.date, grace) ? ` · ${t("en ligne jusqu'au", "online until")} ${formatDateFr(lastOnlineDay(content.date, grace)!, "long", t.lang)}` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex w-full gap-2 sm:w-auto">
                      <Button asChild variant={r.status === "awaiting_payment" ? "outline" : "default"} size="sm" className="flex-1 sm:flex-none">
                        <Link href={href}>{r.status === "awaiting_payment" ? t("Voir le paiement", "View payment") : t("Gérer", "Manage")}</Link>
                      </Button>
                      {r.status !== "suspended" && (
                      <form action={deleteMyInvitation}>
                        <input type="hidden" name="invitationId" value={r.id} />
                        <ConfirmButton
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          message={
                            r.status === "awaiting_payment"
                              ? t("Annuler cette commande et supprimer l'invitation ?", "Cancel this order and delete the invitation?")
                              : t("Supprimer définitivement cette invitation, ses réponses, invités et photos ? Le lien partagé ne fonctionnera plus. Cette action est irréversible et n'ouvre pas droit à un remboursement.", "Permanently delete this invitation, its RSVPs, guests and photos? The shared link will stop working. This action is irreversible and does not entitle you to a refund.")
                          }
                        >
                          {r.status === "awaiting_payment" ? t("Annuler", "Cancel") : t("Supprimer", "Delete")}
                        </ConfirmButton>
                      </form>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
