import type { Metadata } from "next";

import { PasswordForm } from "@/components/password-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Mot de passe oublié", "Forgot password"), robots: { index: false } };
}

export default function ForgotPage() {
  return (
    <>
      <SiteHeader />
      <main className="px-4 py-16"><PasswordForm mode="forgot" /></main>
      <SiteFooter />
    </>
  );
}
