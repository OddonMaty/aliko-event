import type { Metadata } from "next";
import Link from "next/link";

import { PasswordForm } from "@/components/password-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Nouveau mot de passe", "New password"), robots: { index: false } };
}

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = await getT();
  return (
    <>
      <SiteHeader />
      <main className="px-4 py-16">
        {token ? <PasswordForm mode="reset" token={token} /> : (
          <p className="text-center text-sm">{t("Lien incomplet.", "Incomplete link.")} <Link href="/mot-de-passe-oublie" className="text-primary underline-offset-4 hover:underline">{t("Demander un nouveau lien", "Request a new link")}</Link></p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
