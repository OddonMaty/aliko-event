import type { Metadata } from "next";

import { ContactLine, LegalPage, LegalSection } from "@/components/legal-page";
import { CONTACT_EMAIL } from "@/lib/legal";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Suppression du compte", "Account deletion") };
}

export default async function AccountDeletionPage() {
  const t = await getT();
  return (
    <LegalPage
      current="/suppression-compte"
      title={t("Suppression du compte", "Account deletion")}
      intro={t(
        "Vous pouvez supprimer votre compte Aliko Event à tout moment. Cette page explique comment faire, ce qui est effacé et ce que nous devons conserver.",
        "You can delete your Aliko Event account at any time. This page explains how, what is erased and what we are required to keep.",
      )}
    >
      <LegalSection title={t("Depuis l'application", "From the app")}>
        <ol>
          <li>{t("Ouvrez Aliko Event et connectez-vous.", "Open Aliko Event and sign in.")}</li>
          <li>{t("Allez dans Profil, puis Paramètres.", "Go to Profile, then Settings.")}</li>
          <li>{t("Touchez « Supprimer mon compte » et entrez votre mot de passe.", "Tap \"Delete my account\" and enter your password.")}</li>
          <li>{t("Confirmez. La suppression est immédiate et définitive.", "Confirm. Deletion is immediate and permanent.")}</li>
        </ol>
      </LegalSection>

      <LegalSection title={t("Par e-mail", "By email")}>
        <p>
          {t(
            "Si vous ne pouvez plus ouvrir l'application, écrivez-nous depuis l'adresse e-mail de votre compte à",
            "If you can no longer open the app, write to us from your account's email address at",
          )}{" "}
          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Suppression de compte")}`} className="text-primary underline-offset-4 hover:underline">
            {CONTACT_EMAIL}
          </a>
          {t(". Nous supprimons le compte sous 30 jours maximum.", ". We delete the account within 30 days at most.")}
        </p>
      </LegalSection>

      <LegalSection title={t("Ce qui est supprimé", "What is erased")}>
        <ul>
          <li>{t("Votre nom, votre adresse e-mail et votre numéro de téléphone.", "Your name, email address and phone number.")}</li>
          <li>{t("Vos invitations, avec leurs invités, photos, réponses et mots doux, ainsi que vos brouillons.", "Your invitations, with their guests, photos, replies and guestbook messages, as well as your drafts.")}</li>
          <li>{t("Vos appareils enregistrés pour les notifications, vos rôles et vos coordonnées de versement.", "Your devices registered for notifications, your roles and your payout details.")}</li>
          <li>{t("Vos demandes d'hôtel à venir (annulées) et vos coordonnées sur les demandes passées.", "Your upcoming hotel requests (cancelled) and your details on past requests.")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Ce que nous conservons", "What we keep")}>
        <p>
          {t(
            "Les reçus de paiement, les billets (événements et transport) et les listes d'embarquement sont conservés sans votre nom ni votre e-mail, pour nos obligations comptables et légales, et pour pouvoir traiter un remboursement ou un litige. Les journaux de sécurité sont conservés pour la durée prévue par notre politique de confidentialité.",
            "Payment receipts, tickets (events and transport) and boarding lists are kept without your name or email, for our accounting and legal obligations and to handle any refund or dispute. Security logs are kept for the period set out in our privacy policy.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Quand la suppression est refusée", "When deletion is refused")}>
        <p>
          {t(
            "Nous ne supprimons pas un compte administrateur depuis l'application. Nous refusons aussi la suppression si vous organisez un événement à venir avec des billets vendus, ou s'il vous reste des ventes de billets à recevoir : annulez l'événement ou contactez-nous d'abord, afin que les acheteurs et vous soyez réglés.",
            "We do not delete an administrator account from the app. We also refuse deletion if you organize an upcoming event with tickets sold, or still have ticket sales to be paid out: cancel the event or contact us first, so that buyers and you are settled.",
          )}
        </p>
        <ContactLine />
      </LegalSection>
    </LegalPage>
  );
}
