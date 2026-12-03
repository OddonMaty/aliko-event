import { SamplePhotoCard } from "@/components/admin-sample-photo";
import { CATEGORIES } from "@/lib/catalog";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { SAMPLE_THEMES, unsplashUrl } from "@/lib/samples";
import { getSettings } from "@/lib/settings";
import { PageTitle } from "../ui";

export default async function SamplePhotosPage() {
  const t = await getT();
  const s = await getSettings();
  const label = (id: string) => { const c = CATEGORIES.find((x) => x.id === id); return c ? td(t.lang, c.label) : id; };
  return (
    <>
      <PageTitle
        title={t("Photos d'exemple", "Sample photos")}
        hint={t(
          "Les photos montrées dans la page Modèles et dans les nouvelles invitations. Remplacez-les petit à petit par de vraies photos d'événements (JPEG, PNG ou WebP, 4 Mo maximum).",
          "The photos shown on the Templates page and in new invitations. Gradually replace them with real event photos (JPEG, PNG or WebP, 4 MB maximum).",
        )}
      />
      <p className="text-muted-foreground mb-4 rounded-lg border border-dashed p-3 text-xs">
        {t(
          "N'utilisez que des photos dont vous avez les droits (les vôtres, ou prises avec l'accord écrit des personnes visibles). Le changement s'affiche en une minute environ.",
          "Only use photos you hold the rights to (your own, or taken with the written consent of the people shown). The change appears within about a minute.",
        )}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SAMPLE_THEMES.map((th) => (
          <SamplePhotoCard key={th} theme={th} label={label(th)} src={s.samples[th] ?? unsplashUrl(th, 600)!} custom={!!s.samples[th]} />
        ))}
      </ul>
    </>
  );
}
