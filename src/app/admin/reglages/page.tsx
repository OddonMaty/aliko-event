import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES, TIERS, TIER_INFO } from "@/lib/catalog";
import { ticketCommission } from "@/lib/commission";
import { td } from "@/lib/i18n";
import { getT } from "@/lib/i18n-server";
import { getSettings } from "@/lib/settings";
import { updateSettings } from "../actions";
import { ConfirmButton } from "../confirm-button";
import { PageTitle, Panel } from "../ui";

const usd = (c: number) => (c / 100).toFixed(2);
const label = (tier: string) => tier.charAt(0).toUpperCase() + tier.slice(1);

function Save({ section, text }: { section: string; text: string }) {
  return (
    <div className="mt-4 flex justify-end border-t pt-4">
      <input type="hidden" name="section" value={section} />
      <Button type="submit">{text}</Button>
    </div>
  );
}

function Num({ name, defaultValue, step = 1, min = 0, max, label: l }: { name: string; defaultValue: number | string; step?: number | string; min?: number; max?: number; label: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name} className="text-xs">{l}</Label>
      <Input id={name} name={name} type="number" inputMode="decimal" defaultValue={defaultValue} step={step} min={min} max={max} required />
    </div>
  );
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; erreur?: string }> }) {
  const t = await getT();
  const SAVED: Record<string, string> = {
    prix: t("Prix enregistrés.", "Prices saved."),
    formules: t("Formules enregistrées.", "Plans saved."),
    boissons: t("Boissons enregistrées.", "Drinks saved."),
    invites: t("Réglages des invitations enregistrés.", "Invitation settings saved."),
    billetterie: t("Commission de la billetterie enregistrée.", "Ticketing commission saved."),
    transport: t("Commission des voyages enregistrée.", "Travel commission saved."),
    reset: t("Réglages remis aux valeurs d'origine.", "Settings restored to their original values."),
  };
  const ERRORS: Record<string, string> = {
    "boissons-max": t(
      "Vous avez coché plus de boissons d'office que le maximum autorisé. Augmentez le maximum ou décochez des boissons, rien n'a été enregistré.",
      "You ticked more default drinks than the allowed maximum. Raise the maximum or untick some drinks; nothing was saved.",
    ),
  };
  const save = t("Enregistrer", "Save");
  const { saved, erreur } = await searchParams;
  const s = await getSettings();
  const presets = s.drinks.presets;

  return (
    <>
      <PageTitle
        title={t("Réglages", "Settings")}
        hint={t(
          "Prix, formules, boissons et options des invitations. Les changements s'appliquent tout de suite aux nouvelles ventes et aux invitations en cours.",
          "Prices, plans, drinks and invitation options. Changes apply immediately to new sales and to existing invitations.",
        )}
      />

      {erreur && ERRORS[erreur] && (
        <p role="alert" className="border-destructive/40 bg-destructive/5 mb-4 rounded-lg border px-4 py-3 text-sm">{ERRORS[erreur]}</p>
      )}
      {saved && SAVED[saved] && (
        <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{SAVED[saved]}
        </p>
      )}

      <div className="space-y-4">
        <form action={updateSettings}>
          <Panel title={t("Prix", "Prices")} hint={t("En dollars. Prix de base pour 50 invités, puis un supplément par invité au-delà. Les commandes déjà payées ne changent pas.", "In dollars. Base price for 50 guests, then a surcharge per extra guest. Orders already paid do not change.")}>
            <div className="space-y-4">
              {CATEGORIES.map((c) => (
                <fieldset key={c.id} className="rounded-lg border p-3">
                  <legend className="px-1 text-sm font-medium">{td(t.lang, c.label)}</legend>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {TIERS.map((tier) => (
                      <Num key={tier} name={`price:${c.id}:${tier}`} label={td(t.lang, label(tier))} defaultValue={usd(s.prices[c.id]![tier])} step="0.01" min={1} />
                    ))}
                    <Num name={`extra:${c.id}`} label={t("Par invité en plus", "Per extra guest")} defaultValue={usd(s.prices[c.id]!.extraGuestCents)} step="0.01" />
                  </div>
                </fieldset>
              ))}
              <div className="space-y-1.5">
                <Label htmlFor="guestLimits" className="text-xs">{t("Paliers d'invités proposés (séparés par des virgules)", "Guest tiers offered (separated by commas)")}</Label>
                <Input id="guestLimits" name="guestLimits" defaultValue={s.guestLimits.join(", ")} inputMode="numeric" required />
                <p className="text-muted-foreground text-xs">{t("50 est toujours proposé : c'est la base du tarif. Maximum 8 paliers, de 10 à 5000.", "50 is always offered: it is the pricing base. Maximum 8 tiers, from 10 to 5000.")}</p>
              </div>
            </div>
            <div className="mt-4 max-w-xs">
              <Num name="grace" label={t("Suppression automatique : jours après l'événement (0 à 60)", "Automatic deletion: days after the event (0 to 60)")} defaultValue={s.retention.graceDays} min={0} max={60} />
              <p className="text-muted-foreground mt-1.5 text-xs">{t("L'invitation, ses invités, réponses, mots doux et photos restent en ligne ce nombre de jours après le jour de l'événement, puis sont supprimés. S'applique aux invitations créées ou enregistrées après le changement.", "The invitation, its guests, replies, messages and photos stay online this many days after the event day, then are deleted. Applies to invitations created or saved after the change.")}</p>
            </div>
            <p className="text-muted-foreground mt-3 text-xs"><strong>{t("Où ça s'applique :", "Where this applies:")}</strong> {t("boutique, page Modèles, accueil, paiement des nouvelles commandes. Les commandes déjà payées gardent leur prix.", "shop, Templates page, home page, payment of new orders. Orders already paid keep their price.")}</p>
            <Save section="prix" text={save} />
          </Panel>
        </form>

        <form action={updateSettings}>
          <Panel title={t("Formules", "Plans")} hint={t("Ce que chaque formule autorise. Le texte des formules sur le site se met à jour tout seul.", "What each plan allows. The plan text on the site updates by itself.")}>
            <div className="grid gap-3 sm:grid-cols-3">
              {TIERS.map((tier) => (
                <fieldset key={tier} className="rounded-lg border p-3">
                  <legend className="px-1 text-sm font-medium">{td(t.lang, TIER_INFO[tier].label)}</legend>
                  <div className="space-y-3">
                    <Num name={`photos:${tier}`} label={t("Photos (1 à 12)", "Photos (1 to 12)")} defaultValue={s.tiers[tier].maxPhotos} min={1} max={12} />
                    <Num name={`program:${tier}`} label={t("Étapes du programme (0 à 12)", "Program steps (0 to 12)")} defaultValue={s.tiers[tier].maxProgram} min={0} max={12} />
                  </div>
                </fieldset>
              ))}
            </div>
            <p className="text-muted-foreground mt-3 text-xs">{t("Mettre 0 étape retire le programme de la formule. Si vous réduisez une limite, les invitations qui la dépassent devront être ajustées à leur prochaine sauvegarde.", "Setting 0 steps removes the program from the plan. If you lower a limit, invitations that exceed it will need to be adjusted the next time they are saved.")}</p>
            <p className="text-muted-foreground mt-3 text-xs"><strong>{t("Où ça s'applique :", "Where this applies:")}</strong> {t("texte des formules, achat, éditeur (nombre de photos et d'étapes autorisé) et enregistrement des invitations.", "plan text, purchase, editor (allowed number of photos and steps) and saving of invitations.")}</p>
            <Save section="formules" text={save} />
          </Panel>
        </form>

        <form action={updateSettings}>
          <Panel title={t("Boissons", "Drinks")} hint={t("La liste proposée aux organisateurs, et celles cochées d'office dans les nouvelles invitations.", "The list offered to organizers, and the drinks ticked by default in new invitations.")}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="presets" className="text-xs">{t("Boissons proposées (une par ligne)", "Drinks offered (one per line)")}</Label>
                <textarea id="presets" name="presets" rows={10} defaultValue={presets.join("\n")} className="border-input bg-background w-full rounded-md border px-3 py-2 text-base md:text-sm" required />
              </div>
              <div className="space-y-3">
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium">{t("Cochées d'office dans les nouvelles invitations", "Ticked by default in new invitations")}</legend>
                  <div className="grid max-h-56 gap-1 overflow-y-auto pr-1">
                    {presets.map((d) => (
                      <label key={d} className="flex min-h-9 items-center gap-2 text-sm">
                        <input type="checkbox" name={`default:${d}`} defaultChecked={s.drinks.defaults.includes(d)} className="accent-primary size-4" />{d}
                      </label>
                    ))}
                  </div>
                  <p className="text-muted-foreground text-xs">{t("Après avoir ajouté une boisson dans la liste, enregistrez, puis cochez-la ici.", "After adding a drink to the list, save, then tick it here.")}</p>
                </fieldset>
                <Num name="max" label={t("Boissons que l'organisateur peut proposer (1 à 20)", "Drinks the organizer can offer (1 to 20)")} defaultValue={s.drinks.max} min={1} max={20} />
                <p className="text-muted-foreground text-xs">{t("C'est le nombre de boissons au choix dans une invitation, pas le nombre qu'un invité peut prendre : chaque invité en choisit une. Mettre 1 revient à n'en proposer qu'une seule.", "This is the number of drinks to choose from in an invitation, not the number a guest can take: each guest picks one. Setting it to 1 means offering only one.")}</p>
              </div>
            </div>
            <p className="text-muted-foreground mt-3 text-xs"><strong>{t("Où ça s'applique :", "Where this applies:")}</strong> {t("éditeur de l'organisateur (liste et plafond) et invitation publiée. Les boissons cochées d'office ne concernent que les NOUVELLES invitations.", "organizer editor (list and cap) and published invitation. Drinks ticked by default only affect NEW invitations.")}</p>
            <Save section="boissons" text={save} />
          </Panel>
        </form>

        <form action={updateSettings}>
          <Panel title={t("Invitations", "Invitations")} hint={t("Ce que vos clients peuvent proposer à leurs invités.", "What your customers can offer their guests.")}>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium">{t("Sections disponibles", "Available sections")}</legend>
              {([["guestbook", t("Mots doux (messages publics des invités)", "Guestbook (public messages from guests)"), s.sections.guestbook], ["map", t("Carte du lieu", "Venue map"), s.sections.map], ["drinks", t("Choix de boisson", "Drink choice"), s.sections.drinks]] as const).map(([k, l, on]) => (
                <label key={k} className="flex min-h-10 items-center gap-3 text-sm">
                  <input type="checkbox" name={k} defaultChecked={on} className="accent-primary size-4" />{l}
                </label>
              ))}
              <p className="text-muted-foreground text-xs">{t("Une section décochée disparaît du formulaire des organisateurs et des invitations déjà publiées.", "An unticked section disappears from the organizers' form and from invitations already published.")}</p>
            </fieldset>
            <p className="text-muted-foreground mt-3 text-xs"><strong>{t("Où ça s'applique :", "Where this applies:")}</strong> {t("éditeur de l'organisateur et invitations déjà publiées : une section décochée disparaît partout.", "organizer editor and invitations already published: an unticked section disappears everywhere.")}</p>
            <Save section="invites" text={save} />
          </Panel>
        </form>

        <form action={updateSettings}>
          <Panel title={t("Billetterie : commission", "Ticketing: commission")} hint={t("Retenue sur chaque billet payant vendu par un organisateur : un pourcentage du prix plus un petit montant fixe. Elle s'applique aux nouvelles ventes ; les ventes déjà faites gardent leur commission.", "Withheld on each paid ticket sold by an organizer: a percentage of the price plus a small fixed amount. It applies to new sales; past sales keep their commission.")}>
            <div className="grid gap-3 sm:grid-cols-4">
              <Num name="delay" label={t("Reversement : jours après l'événement", "Payout: days after the event")} defaultValue={s.payouts.delayDays} min={0} max={30} />
              <Num name="refundHours" label={t("Remboursement par l'acheteur : heures avant l'événement (0 = non)", "Buyer refund: hours before the event (0 = off)")} defaultValue={s.refunds.windowHours} min={0} max={720} />
              <Num name="percent" label={t("Pourcentage du prix (0 à 30 %)", "Percentage of price (0 to 30%)")} defaultValue={s.ticketing.percentBps / 100} step="0.1" min={0} max={30} />
              <Num name="fixed" label={t("Montant fixe par billet ($)", "Fixed amount per ticket ($)")} defaultValue={usd(s.ticketing.fixedCents)} step="0.01" min={0} max={5} />
              <Num name="cap" label={t("Plafond par billet ($, 0 = aucun)", "Cap per ticket ($, 0 = none)")} defaultValue={usd(s.ticketing.capCents)} step="0.01" min={0} max={50} />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-muted-foreground border-b text-left text-xs"><th className="py-1.5 pr-3 font-normal">{t("Prix du billet", "Ticket price")}</th><th className="pr-3 font-normal">{t("Votre commission", "Your commission")}</th><th className="pr-3 font-normal">{t("En %", "As %")}</th><th className="font-normal">{t("L'organisateur reçoit", "Organizer receives")}</th></tr></thead>
                <tbody>
                  {[200, 300, 500, 1000, 1500, 2000, 5000, 10000].map((p) => {
                    const c = ticketCommission(p, s.ticketing);
                    return (
                      <tr key={p} className="border-b last:border-0 tabular-nums">
                        <td className="py-1.5 pr-3">{usd(p)} $</td><td className="pr-3">{usd(c)} $</td><td className="pr-3">{((c / p) * 100).toFixed(1)} %</td><td>{usd(p - c)} $</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-muted-foreground mt-2 text-xs">{t("Tableau calculé avec les valeurs enregistrées. Pensez à retirer les frais de paiement FlexPay de votre commission pour connaître votre vrai bénéfice.", "Table computed with the saved values. Remember to subtract FlexPay payment fees from your commission to get your real profit.")}</p>
            </div>
            <Save section="billetterie" text={save} />
          </Panel>
        </form>

        <form action={updateSettings}>
          <Panel title={t("Voyages : commission", "Travel: commission")} hint={t("Retenue sur chaque billet de bateau ou de bus vendu : un pourcentage du prix plus un petit montant fixe, plafonnable. Elle s'applique aux nouvelles ventes ; les ventes déjà faites gardent leur commission, et elle est rendue en cas de remboursement. Les compagnies voient ce taux quand elles créent un départ.", "Withheld on each boat or bus ticket sold: a percentage of the price plus a small fixed amount, optionally capped. It applies to new sales; past sales keep their commission, and it is returned on refunds. Companies see this rate when they create a trip.")}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Num name="tpercent" label={t("Pourcentage du prix (0 à 30 %)", "Percentage of price (0 to 30%)")} defaultValue={s.transport.percentBps / 100} step="0.1" min={0} max={30} />
              <Num name="tfixed" label={t("Montant fixe par billet ($)", "Fixed amount per ticket ($)")} defaultValue={usd(s.transport.fixedCents)} step="0.01" min={0} max={5} />
              <Num name="tcap" label={t("Plafond par billet ($, 0 = aucun)", "Cap per ticket ($, 0 = none)")} defaultValue={usd(s.transport.capCents)} step="0.01" min={0} max={50} />
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-muted-foreground border-b text-left text-xs"><th className="py-1.5 pr-3 font-normal">{t("Prix du billet", "Ticket price")}</th><th className="pr-3 font-normal">{t("Votre commission", "Your commission")}</th><th className="pr-3 font-normal">{t("En %", "As %")}</th><th className="font-normal">{t("La compagnie reçoit", "Company receives")}</th></tr></thead>
                <tbody>
                  {[500, 1000, 1500, 3000, 4500, 10000].map((p) => {
                    const c = ticketCommission(p, s.transport);
                    return (
                      <tr key={p} className="border-b last:border-0 tabular-nums">
                        <td className="py-1.5 pr-3">{usd(p)} $</td><td className="pr-3">{usd(c)} $</td><td className="pr-3">{((c / p) * 100).toFixed(1)} %</td><td>{usd(p - c)} $</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-muted-foreground mt-2 text-xs">{t("Tableau calculé avec les valeurs enregistrées. Retirez les frais de paiement SaaSpay de votre commission pour connaître votre vrai bénéfice.", "Table computed with the saved values. Subtract SaaSpay payment fees from your commission to get your real profit.")}</p>
            </div>
            <Save section="transport" text={save} />
          </Panel>
        </form>

        <form action={updateSettings} className="flex justify-end">
          <input type="hidden" name="section" value="reset" />
          <ConfirmButton message={t("Remettre tous les réglages (prix, formules, boissons, sections) aux valeurs d'origine ?", "Restore all settings (prices, plans, drinks, sections) to their original values?")} variant="outline" size="sm">{t("Remettre aux valeurs d'origine", "Restore original values")}</ConfirmButton>
        </form>
      </div>
    </>
  );
}
