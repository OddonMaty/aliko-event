import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { AutoRefresh } from "@/components/auto-refresh";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import type { Currency } from "@/lib/money";
import { settleSaspayTicketOrder } from "@/lib/saspay";
import { UUID_RE } from "@/lib/ticketing";

export const metadata: Metadata = { title: "Confirmation du paiement", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TicketReturnPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const user = await requireUser(`/billets/retour?order=${order ?? ""}`);
  if (!order || !UUID_RE.test(order)) notFound();
  const rows = await q<{ id: string; status: string; saspay_session_id: string | null; amount: number; currency: Currency; created_at: string }>`
    SELECT id::text AS id, status, saspay_session_id, amount, currency, created_at FROM ticket_orders WHERE id = ${order} AND buyer_id = ${user.id}`;
  const o = rows[0];
  if (!o) notFound();

  let status = o.status;
  if (status === "pending" && o.saspay_session_id) {
    try {
      status = await settleSaspayTicketOrder({ id: o.id, saspay_session_id: o.saspay_session_id, amount: o.amount, currency: o.currency, status });
    } catch (e) {
      console.error("[billets/retour]", e);
    }
    if (status === "pending" && Date.now() - new Date(o.created_at).getTime() > 30 * 60_000) {
      await q`UPDATE ticket_orders SET status = 'cancelled' WHERE id = ${o.id} AND status = 'pending'`;
      status = "cancelled";
    }
  }

  const paid = status === "paid";
  const pending = status === "pending";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-20">
        <AutoRefresh active={pending} />
        <Card>
          <CardHeader className="items-center text-center">
            {paid ? <CheckCircle2 className="text-primary size-10" /> : pending ? <Loader2 className="size-10 animate-spin" /> : <XCircle className="text-destructive size-10" />}
            <CardTitle className="text-2xl">{paid ? "Paiement confirmé" : pending ? "Confirmation en cours…" : "Paiement non abouti"}</CardTitle>
            <CardDescription>
              {paid ? "Vos billets avec QR code sont prêts." : pending ? "Validez le paiement sur votre téléphone si ce n'est pas déjà fait. Cette page se met à jour toute seule." : "Aucun montant n'a été débité pour cette commande. Vous pouvez réessayer depuis la page de l'événement."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild><Link href="/billets">{paid ? "Voir mes billets" : "Mes billets"}</Link></Button>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
