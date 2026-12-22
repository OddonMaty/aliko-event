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
import { settleSaspayTransportOrder } from "@/lib/saspay";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "Confirmation du paiement", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function TransportReturnPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const user = await requireUser(`/transport/retour?order=${order ?? ""}`);
  if (!order || !UUID_RE.test(order)) notFound();
  const rows = await q<{ id: string; status: string; saspay_session_id: string | null; amount: number; currency: Currency; created_at: string }>`
    SELECT id::text AS id, status, saspay_session_id, amount, currency, created_at FROM transport_orders WHERE id = ${order} AND buyer_id = ${user.id}`;
  const o = rows[0];
  if (!o) notFound();

  let status = o.status;
  if (status === "pending" && o.saspay_session_id) {
    try {
      status = await settleSaspayTransportOrder({ id: o.id, saspay_session_id: o.saspay_session_id, amount: o.amount, currency: o.currency, status });
    } catch (e) {
      console.error("[transport/retour]", e);
    }
    if (status === "pending" && Date.now() - new Date(o.created_at).getTime() > 30 * 60_000) {
      await q`UPDATE transport_orders SET status = 'cancelled' WHERE id = ${o.id} AND status = 'pending'`;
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
              {paid ? "Vos billets de voyage avec QR code sont prêts dans l'application." : pending ? "Validez le paiement sur votre téléphone si ce n'est pas déjà fait. Cette page se met à jour toute seule." : "Aucun montant n'a été débité pour cette commande. Vous pouvez réessayer depuis l'application."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button asChild><Link href="/">Retour à l'accueil</Link></Button>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
