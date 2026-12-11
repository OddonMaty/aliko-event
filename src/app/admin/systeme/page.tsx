import { CheckCircle2, CircleAlert, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fmtDateTime } from "@/lib/admin";
import { CATEGORIES, TIERS } from "@/lib/catalog";
import { q } from "@/lib/db";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { formatUsdCents, usdCdfRate } from "@/lib/money";
import { isSaspay, saspaySandbox } from "@/lib/saspay";
import { isTestPayments } from "@/lib/testmode";
import { loadCatalog } from "@/lib/settings";
import { purgeStaleDrafts } from "../actions";
import { ConfirmButton } from "../confirm-button";
import { PageTitle, Panel } from "../ui";

const has = (...names: string[]) => names.every((n) => !!process.env[n]);

export default async function SystemPage() {
  const t = await getT();
  await loadCatalog();
  const [db, lastPurge, stale, errors] = await Promise.all([
    q<{ size: string; users: number; invitations: number; rsvps: number }>`
      SELECT pg_size_pretty(pg_database_size(current_database())) AS size,
             (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM invitations) AS invitations, (SELECT count(*)::int FROM rsvps) AS rsvps`,
    q<{ created_at: string; meta: { purged?: number; failed?: number } | null }>`SELECT created_at, meta FROM audit_log WHERE action = 'cron.purge' ORDER BY id DESC LIMIT 1`,
    q<{ n: number }>`SELECT count(*)::int AS n FROM invitations WHERE status = 'draft' AND published_at IS NULL AND updated_at < now() - interval '180 days'`,
    q<{ n: number }>`SELECT count(*)::int AS n FROM audit_log WHERE action LIKE 'error.%' AND created_at > now() - interval '24 hours'`,
  ]);
  const purge = lastPurge[0];
  const test = isTestPayments();

  const sas = isSaspay();
  const checks: { label: string; ok: boolean; hint: string; critical?: boolean }[] = [
    { label: t("Paiement FlexPay", "FlexPay payments"), ok: (sas || (!test && has("FLEXPAY_MERCHANT", "FLEXPAY_TOKEN", "FLEXPAY_CALLBACK_SECRET"))), critical: !sas, hint: test ? t("Mode test actif : aucun vrai paiement.", "Test mode active: no real payments.") : t("Identifiants FlexPay et secret de callback.", "FlexPay credentials and callback secret.") },
    { label: t("Paiement SaaSpay", "SaaSpay payments"), ok: sas && has("SASPAY_WEBHOOK_SECRET"), hint: sas ? (saspaySandbox() ? t("Sandbox (clé sk_test) : aucun vrai argent.", "Sandbox (sk_test key): no real money.") : t("Production (clé sk_live).", "Live (sk_live key).")) : t("Ajoutez PAYMENT_PROVIDER=saspay, SASPAY_SECRET_KEY et SASPAY_WEBHOOK_SECRET.", "Add PAYMENT_PROVIDER=saspay, SASPAY_SECRET_KEY and SASPAY_WEBHOOK_SECRET.") },
    { label: t("E-mails (Resend)", "Emails (Resend)"), ok: has("RESEND_API_KEY", "EMAIL_FROM"), hint: t("Code de connexion par e-mail, reçus, mot de passe oublié, notifications de réponses et alertes de remboursement.", "Email sign-in code, receipts, password reset, reply notifications and refund alerts.") },
    { label: t("Connexion avec Google", "Sign in with Google"), ok: has("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"), hint: t("Bouton « Continuer avec Google » sur les pages de connexion et d'inscription.", "\"Continue with Google\" button on the sign-in and sign-up pages.") },
    { label: t("Notifications push", "Push notifications"), ok: has("VAPID_PRIVATE_KEY", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"), hint: t("Alertes sur le téléphone de l'organisateur.", "Alerts on the organizer's phone.") },
    { label: t("Stockage des photos", "Photo storage"), ok: has("BLOB_READ_WRITE_TOKEN"), critical: true, hint: "Vercel Blob." },
    { label: t("Anti-bot Turnstile", "Turnstile anti-bot"), ok: has("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"), hint: t("Protège inscription, connexion et réponses.", "Protects sign-up, sign-in and replies.") },
    { label: t("Nettoyage automatique", "Automatic cleanup"), ok: has("CRON_SECRET"), critical: true, hint: t("Suppression des invitations expirées.", "Deletion of expired invitations.") },
    { label: t("Infos de l'entreprise", "Company info"), ok: has("NEXT_PUBLIC_COMPANY_NAME", "NEXT_PUBLIC_CONTACT_EMAIL"), hint: t("Affichées dans les pages légales.", "Shown on the legal pages.") },
  ];

  return (
    <>
      <PageTitle title={t("Système", "System")} hint={t("Configuration, nettoyage automatique, base de données et tarifs.", "Configuration, automatic cleanup, database and pricing.")} />

      <div className="space-y-4">
        <Panel title={t("Configuration", "Configuration")} hint={t("Seule la présence des réglages est affichée, jamais leur valeur.", "Only whether each setting is present is shown, never its value.")}>
          <ul className="divide-y">
            {checks.map((c) => (
              <li key={c.label} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                {c.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <CircleAlert className={`mt-0.5 size-5 shrink-0 ${c.critical ? "text-destructive" : "text-amber-600 dark:text-amber-400"}`} />}
                <div className="text-sm">
                  <p className="font-medium">{c.label} <span className="text-muted-foreground font-normal">· {c.ok ? t("configuré", "configured") : t("à configurer", "to configure")}</span></p>
                  <p className="text-muted-foreground text-xs">{c.hint}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={t("Nettoyage automatique", "Automatic cleanup")} hint={t("Tous les jours à 02 h (heure de Kinshasa).", "Every day at 2 a.m. (Kinshasa time).")}>
            <p className="text-sm">
              {purge ? <>{t("Dernière exécution :", "Last run:")} <strong>{fmtDateTime(purge.created_at, t.lang)}</strong> — {t(`${purge.meta?.purged ?? 0} supprimée(s), ${purge.meta?.failed ?? 0} échec(s).`, `${purge.meta?.purged ?? 0} deleted, ${purge.meta?.failed ?? 0} failed.`)}</> : <>{t("Aucune exécution enregistrée pour l'instant.", "No run recorded yet.")}</>}
            </p>
            <form action={purgeStaleDrafts} className="mt-4 border-t pt-4">
              <p className="text-muted-foreground mb-2 text-xs">{t("Brouillons jamais publiés et inactifs depuis 180 jours :", "Drafts never published and inactive for 180 days:")} {stale[0]?.n ?? 0}.</p>
              <ConfirmButton message={t("Supprimer ces brouillons inactifs et leurs photos ?", "Delete these inactive drafts and their photos?")} variant="outline" size="sm" disabled={!stale[0]?.n}><Trash2 className="size-4" />{t("Supprimer les brouillons inactifs", "Delete inactive drafts")}</ConfirmButton>
            </form>
          </Panel>

          <Panel title={t("Base de données et erreurs", "Database and errors")}>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground text-xs">{t("Taille", "Size")}</dt><dd className="font-semibold">{db[0]?.size}</dd></div>
              <div><dt className="text-muted-foreground text-xs">{t("Erreurs (24 h)", "Errors (24 h)")}</dt><dd className={`font-semibold ${errors[0]?.n ? "text-destructive" : ""}`}>{errors[0]?.n ?? 0}</dd></div>
              <div><dt className="text-muted-foreground text-xs">{t("Taux USD → CDF", "USD → CDF rate")}</dt><dd className="font-semibold">{usdCdfRate()}</dd></div>
              <div><dt className="text-muted-foreground text-xs">{t("Paiements", "Payments")}</dt><dd className="font-semibold">{test ? t("Mode test", "Test mode") : t("Réels", "Live")}</dd></div>
            </dl>
            <p className="text-muted-foreground mt-4 border-t pt-3 text-xs">
              {t("Les sauvegardes et la restauration à un instant donné se gèrent dans la console Neon (historique de restauration).", "Backups and point-in-time restore are managed in the Neon console (restore history).")}
            </p>
          </Panel>
        </div>

        <Panel title={t("Tarifs en vigueur", "Current pricing")} hint={t("Prix de base pour 50 invités, en dollars. Le supplément s'applique au-delà de 50 invités.", "Base price for 50 guests, in dollars. The surcharge applies beyond 50 guests.")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="py-2 pr-4 font-medium">{t("Catégorie", "Category")}</th>
                  {TIERS.map((tier) => <th key={tier} className="px-2 py-2 text-right font-medium">{td(t.lang, tier.charAt(0).toUpperCase() + tier.slice(1))}</th>)}
                  <th className="py-2 pl-2 text-right font-medium">{t("Par invité en plus", "Per extra guest")}</th>
                </tr>
              </thead>
              <tbody>
                {CATEGORIES.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-2 pr-4">{td(t.lang, c.label)}</td>
                    {TIERS.map((tier) => <td key={tier} className="px-2 py-2 text-right tabular-nums">{formatUsdCents(c.prices[tier])}</td>)}
                    <td className="py-2 pl-2 text-right tabular-nums">{formatUsdCents(c.extraGuestCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button asChild variant="link" size="sm" className="mt-2 h-auto p-0"><a href="/admin/reglages">{t("Modifier les tarifs", "Edit pricing")}</a></Button>
        </Panel>
      </div>
    </>
  );
}
