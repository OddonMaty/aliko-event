import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TemplateCard } from "@/components/template-card";
import { Button } from "@/components/ui/button";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { loadCatalog } from "@/lib/settings";
import { CATEGORIES, getCategory, type CategoryId } from "@/lib/catalog";
import { TEMPLATES, templatesForCategory } from "@/lib/templates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Modèles d'invitations", "Invitation templates"),
    description: t("Parcourez nos designs d'invitations numériques par type d'événement.", "Browse our digital invitation designs by event type."),
  };
}

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ categorie?: string }> }) {
  if (!(await cookies()).get("aliko_app")) redirect("/");
  await loadCatalog();
  const t = await getT();
  const lang = t.lang;
  const { categorie } = await searchParams;
  const category = categorie ? getCategory(categorie) : undefined;
  const list = category ? templatesForCategory(category.id) : TEMPLATES;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 py-8 md:py-14">
        <div className="mb-8 max-w-2xl">
          <h1 className="text-3xl sm:text-6xl">
            {category ? td(lang, category.label) : t("Tous nos modèles", "All our templates")}
          </h1>
          <p className="text-muted-foreground mt-3">
            {category ? td(lang, category.tagline) : t("Choisissez le design qui vous ressemble, puis personnalisez-le en quelques minutes.", "Choose the design that suits you, then personalize it in a few minutes.")}
          </p>
        </div>

        <div className="no-scrollbar bg-background/90 sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-5 mb-8 flex gap-2 overflow-x-auto px-5 py-3 backdrop-blur md:static md:mx-0 md:mb-10 md:flex-wrap md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
          <Button asChild size="sm" className="shrink-0" variant={category ? "outline" : "default"}>
            <Link href="/modeles">{t("Tous", "All")}</Link>
          </Button>
          {CATEGORIES.map((c) => (
            <Button key={c.id} asChild size="sm" className="shrink-0" variant={category?.id === c.id ? "default" : "outline"}>
              <Link href={`/modeles?categorie=${c.id}`}>{td(lang, c.label)}</Link>
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-8 sm:gap-y-10 lg:grid-cols-3">
          {list.map((tpl) => (
            <TemplateCard key={tpl.id} template={tpl} category={category?.id as CategoryId | undefined} />
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
