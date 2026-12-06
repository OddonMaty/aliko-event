import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { TicketPayment } from "@/components/ticket-payment";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { UUID_RE } from "@/lib/ticketing";
import { isTestPayments } from "@/lib/testmode";

export const metadata: Metadata = { title: "Paiement des billets", robots: { index: false } };

export default async function TicketPaymentPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  if (!isTestPayments()) notFound();
  const { order } = await searchParams;
  const user = await requireUser(`/billets/paiement?order=${order ?? ""}`);
  if (!order || !UUID_RE.test(order)) notFound();
  const rows = await q<{ id: string; total: number; reference: string; title: string }>`
    SELECT o.id::text AS id, o.total_usd_cents AS total, o.reference, e.title FROM ticket_orders o JOIN events e ON e.id = o.event_id
    WHERE o.id = ${order} AND o.buyer_id = ${user.id} AND o.status = 'pending'`;
  const o = rows[0];
  if (!o) notFound();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-16"><TicketPayment orderId={o.id} totalUsdCents={o.total} reference={o.reference} title={o.title} /></main>
    </>
  );
}
