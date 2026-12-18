import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { googleConfigured } from "@/lib/google";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Créer un compte", "Create an account") };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const { next, erreur } = await searchParams;
  // Le site n'est plus une application web : on crée son compte dans l'app mobile.
  if (!(await cookies()).get("aliko_app")) redirect("/telecharger");
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(safeNext(next));
  return (
    <>
      <SiteHeader />
      <main className="px-4 py-16">
        <AuthForm mode="register" next={next ? safeNext(next) : undefined} google={googleConfigured()} notice={erreur} />
      </main>
      <SiteFooter />
    </>
  );
}
