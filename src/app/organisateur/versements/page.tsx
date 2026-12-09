import type { Metadata } from "next";
import Link from "next/link";

import { PayoutInfoForm } from "@/components/payout-info-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatUsdCents } from "@/lib/money";
import { OPERATORS, organizerBalance, payoutDelayDays } from "@/lib/payouts";
import { fmtEventDay } from "@/lib/event-format";

export const metadata: Metadata = { title: "Mes versements", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PayoutsPage() {
  const user = await requireUser("/organisateur/versements");
  const [bal, delay, info, history] = await Promise.all([
    organizerBalance(user.id),
    payoutDelayDays(),
    q<{ operator: string; phone: string; holder_name: string }>`SELECT operator, phone, holder_name FROM organizer_payout_info WHERE user_id = ${user.id}`,
    q<{ id: string; amount: number; operator: string | null; destination: string | null; reference: string | null; created_at: string }>`
      SELECT id::text AS id, amount_usd_cents AS amount, operator, destination, reference, created_at::text AS created_at FROM payouts WHERE organizer_id = ${user.id} ORDER BY created_at DESC LIMIT 50`,
  ]);
  const i = info[0];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
        <div>
          <Link href="/organisateur" className="text-muted-foreground text-sm hover:underline">← Espace organisateur</Link>
          <h1 className="mt-1 text-3xl font-semibold">Mes versements</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Votre argent vous est reversé {delay === 0 ? "dès la fin" : `${delay} jour(s) après la date`} de chaque événement, commission d&apos;Aliko Event déduite.
          </p>
        </div>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["À recevoir maintenant", formatUsdCents(bal.due)], ["Après l'événement", formatUsdCents(bal.pending)], ["Déjà versé", formatUsdCents(bal.paid)], ["Total de vos ventes (net)", formatUsdCents(bal.net)]].map(([l, v]) => (
            <div key={l} className="bg-card rounded-xl border p-3"><div className="text-muted-foreground text-xs">{l}</div><div className="text-xl font-semibold">{v}</div></div>
          ))}
        </section>
        {bal.due > 0 && !i && <p role="alert" className="border-primary/40 bg-primary/5 rounded-lg border px-4 py-3 text-sm">Vous avez de l&apos;argent à recevoir : renseignez ci-dessous où vous le verser.</p>}

        <section>
          <h2 className="mb-3 text-xl font-semibold">Où recevoir mes versements</h2>
          <PayoutInfoForm initial={{ operator: i?.operator ?? "airtel", phone: i?.phone ?? "", holderName: i?.holder_name ?? user.name ?? "" }} />
        </section>

        <section>
          <h2 className="mb-3 text-xl font-semibold">Historique</h2>
          {history.length === 0 ? <p className="text-muted-foreground text-sm">Aucun versement pour le moment.</p> : (
            <ul className="divide-y rounded-xl border text-sm">
              {history.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 p-3">
                  <span>{fmtEventDay(p.created_at)} · {OPERATORS[p.operator ?? ""] ?? "Versement"}{p.destination ? ` ${p.destination}` : ""}{p.reference ? ` · réf. ${p.reference}` : ""}</span>
                  <strong className="tabular-nums">{formatUsdCents(p.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
