import type { Metadata } from "next";

import { emptyEvent, EventForm } from "@/components/event-form";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Créer un événement", robots: { index: false } };

export default async function NewEventPage() {
  await requireUser("/organisateur/nouveau");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="mb-6 text-3xl font-semibold">Créer un événement</h1>
        <EventForm initial={emptyEvent} />
      </main>
    </>
  );
}
