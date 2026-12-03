import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { googleConfigured } from "@/lib/google";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Connexion", "Sign in") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const { next, erreur } = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(safeNext(next));
  return (
    <>
      <SiteHeader />
      <main className="px-4 py-16">
        <AuthForm mode="login" next={next ? safeNext(next) : undefined} google={googleConfigured()} notice={erreur} />
      </main>
      <SiteFooter />
    </>
  );
}
