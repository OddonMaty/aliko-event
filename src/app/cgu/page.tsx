import type { Metadata } from "next";
import Link from "next/link";

import { ContactLine, LegalPage, LegalSection } from "@/components/legal-page";
import { getT } from "@/lib/i18n-server";
import { getSettings } from "@/lib/settings";
import { COMPANY_ADDRESS, COMPANY_NAME } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Conditions générales d'utilisation", "General terms of use") };
}

export default async function CguPage() {
  const t = await getT();
  const grace = (await getSettings()).retention.graceDays;
  return (
    <LegalPage
      current="/cgu"
      title={t("Conditions d'utilisation", "Terms of use")}
      intro={t(
        "Ces conditions expliquent ce que vous pouvez faire avec Aliko Event, ce que nous faisons de notre côté, et ce que nous attendons de vous. En créant un compte ou en achetant une invitation, vous les acceptez.",
        "These terms explain what you can do with Aliko Event, what we do on our side, and what we expect from you. By creating an account or buying an invitation, you accept them.",
      )}
    >
      <LegalSection title={t("1. Le service", "1. The service")}>
        <p>
          {t("Aliko Event, édité par", "Aliko Event, published by")} {COMPANY_NAME}
          {COMPANY_ADDRESS ? ` (${COMPANY_ADDRESS})` : ""},{" "}
          {t(
            "permet de créer, personnaliser et partager des invitations numériques pour des événements : mariage, dot, anniversaire, baby shower, baptême, remise de diplôme, conférence, réunion et autres. Chaque invitation dispose d'un lien, d'un QR code, d'une confirmation de présence en ligne et, selon la formule, d'un programme, d'un choix de boissons, d'une carte du lieu et d'un pass personnel par invité.",
            "lets you create, personalize and share digital invitations for events: weddings, dowry ceremonies, birthdays, baby showers, christenings, graduations, conferences, meetings and more. Each invitation has a link, a QR code, online RSVP and, depending on the plan, a schedule, a choice of drinks, a venue map and a personal pass for each guest.",
          )}
        </p>
        <p>
          {t(
            "« Organisateur » désigne la personne qui achète et gère une invitation. « Invité » désigne toute personne qui reçoit le lien d'une invitation.",
            "\"Organizer\" means the person who buys and manages an invitation. \"Guest\" means anyone who receives the link to an invitation.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("2. Votre compte", "2. Your account")}>
        <ul>
          <li>{t("Vous devez avoir 18 ans révolus, ou l'accord d'un représentant légal.", "You must be at least 18 years old, or have the consent of a legal representative.")}</li>
          <li>{t("Les informations que vous donnez (nom, e-mail, téléphone) doivent être exactes.", "The information you provide (name, email, phone) must be accurate.")}</li>
          <li>{t("Votre compte est personnel. Gardez votre mot de passe secret : vous êtes responsable de ce qui est fait depuis votre compte.", "Your account is personal. Keep your password secret: you are responsible for everything done from your account.")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("3. Prix et paiement", "3. Pricing and payment")}>
        <p>
          {t(
            "Vous payez une seule fois, par invitation. Il n'y a pas d'abonnement. Le prix dépend du type d'événement, de la formule (Essentiel, Standard ou Premium) et du nombre d'invités choisi. Il est affiché avant le paiement, en dollars américains (USD) ou en francs congolais (CDF) au taux indiqué au moment de l'achat.",
            "You pay once, per invitation. There is no subscription. The price depends on the type of event, the plan (Essential, Standard or Premium) and the number of guests you choose. It is shown before payment, in US dollars (USD) or Congolese francs (CDF) at the rate indicated at the time of purchase.",
          )}
        </p>
        <p>
          {t(
            "Le paiement se fait par Mobile Money ou par carte bancaire, via notre prestataire SaaSpay. Votre invitation est activée uniquement après confirmation du paiement par le prestataire. Le prix est toujours calculé par nos serveurs : il ne peut pas être modifié depuis votre navigateur.",
            "Payment is made by Mobile Money or bank card, through our provider SaaSpay. Your invitation is activated only after the provider confirms the payment. The price is always calculated by our servers: it cannot be changed from your browser.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("4. Durée et limites", "4. Duration and limits")}>
        <ul>
          <li>
            {t(
              `Votre invitation reste en ligne jusqu'à la fin du jour de l'événement${grace > 0 ? `, plus ${grace} jour${grace > 1 ? "s" : ""}` : ""} (minuit, heure de Kinshasa). Elle est ensuite supprimée automatiquement, avec ses invités, leurs réponses, les mots doux et les photos. Téléchargez la liste de vos invités avant cette date si vous voulez la garder.`,
              `Your invitation stays online until the end of the day of the event${grace > 0 ? `, plus ${grace} day${grace > 1 ? "s" : ""}` : ""} (midnight, Kinshasa time). It is then deleted automatically, along with its guests, their replies, the messages and the photos. Download your guest list before that date if you want to keep it.`,
            )}
          </li>
          <li>{t("Vous pouvez modifier votre invitation autant que vous le souhaitez pendant cette période. Le lien ne change pas.", "You can edit your invitation as often as you like during this period. The link does not change.")}</li>
          <li>{t("Le nombre d'invités, de photos et d'étapes de programme est limité selon votre achat. Au-delà, l'ajout est refusé.", "The number of guests, photos and schedule steps is limited according to your purchase. Beyond that, additions are refused.")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("5. Ce que vous publiez", "5. What you publish")}>
        <p>
          {t(
            "Vous restez propriétaire de vos textes et de vos photos, et vous nous autorisez à les héberger et à les afficher aux personnes qui ont votre lien, uniquement pour fournir le service.",
            "You remain the owner of your text and photos, and you authorize us to host them and display them to the people who have your link, solely to provide the service.",
          )}
        </p>
        <p>
          {t(
            "Vous garantissez avoir le droit d'utiliser les photos et les informations que vous publiez, et d'enregistrer les noms de vos invités. Il est interdit de publier :",
            "You warrant that you have the right to use the photos and information you publish, and to record the names of your guests. It is forbidden to publish:",
          )}
        </p>
        <ul>
          <li>{t("un contenu illégal, haineux, discriminatoire, violent ou à caractère sexuel ;", "illegal, hateful, discriminatory, violent or sexual content;")}</li>
          <li>{t("un message destiné à tromper : escroquerie, hameçonnage, fausse demande d'argent, usurpation d'identité ;", "a message meant to deceive: fraud, phishing, fake requests for money, impersonation;")}</li>
          <li>{t("un contenu qui porte atteinte aux droits d'un tiers (image, nom, droit d'auteur, vie privée) ;", "content that infringes the rights of a third party (image, name, copyright, privacy);")}</li>
          <li>{t("un lien ou un message destiné à promouvoir autre chose que votre événement.", "a link or message meant to promote anything other than your event.")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("6. Signalement et suspension", "6. Reporting and suspension")}>
        <p>
          {t(
            "Chaque invitation comporte un bouton pour signaler un abus. Nous pouvons suspendre sans préavis une invitation qui enfreint ces conditions ou qui présente un risque de fraude, le temps de vérifier. Une invitation suspendue pour violation de ces conditions n'est pas remboursée.",
            "Each invitation has a button to report abuse. We may suspend, without notice, an invitation that breaks these terms or presents a risk of fraud, while we check. An invitation suspended for violating these terms is not refunded.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("7. Propriété intellectuelle", "7. Intellectual property")}>
        <p>
          {t(
            `Les designs, illustrations, textes d'exemple, le code et la marque Aliko Event appartiennent à ${COMPANY_NAME}. En achetant une invitation, vous recevez le droit personnel, non exclusif et non transférable de l'utiliser pour votre événement. Vous ne pouvez pas revendre ou redistribuer nos designs.`,
            `The designs, illustrations, sample texts, code and the Aliko Event brand belong to ${COMPANY_NAME}. By buying an invitation, you receive a personal, non-exclusive and non-transferable right to use it for your event. You may not resell or redistribute our designs.`,
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("8. Disponibilité et responsabilité", "8. Availability and liability")}>
        <p>
          {t(
            "Nous faisons le maximum pour que le service soit disponible, mais nous ne pouvons pas garantir qu'il fonctionne sans interruption (maintenance, panne d'un prestataire, réseau mobile). Vérifiez toujours la date, l'heure et le lieu de votre invitation avant de la partager : vous êtes responsable de l'exactitude de ces informations.",
            "We do our best to keep the service available, but we cannot guarantee that it will run without interruption (maintenance, provider outage, mobile network). Always check the date, time and venue of your invitation before sharing it: you are responsible for the accuracy of this information.",
          )}
        </p>
        <p>
          {t(
            "Nous ne sommes pas responsables de l'organisation de votre événement, ni des dommages indirects (événement manqué, perte de revenus). Dans tous les cas, notre responsabilité est limitée au montant que vous avez payé pour l'invitation concernée, sauf faute intentionnelle ou lourde de notre part.",
            "We are not responsible for the organization of your event, nor for indirect damages (a missed event, loss of income). In all cases, our liability is limited to the amount you paid for the invitation concerned, except in the case of intentional misconduct or gross negligence on our part.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("9. Remboursement, données et cookies", "9. Refunds, data and cookies")}>
        <p>
          {t("Les cas de remboursement sont décrits dans la", "Refund cases are described in the")}{" "}
          <Link href="/remboursement" className="text-primary underline-offset-4 hover:underline">{t("politique de remboursement", "refund policy")}</Link>
          {t(". L'usage de vos données est expliqué dans la", ". How your data is used is explained in the")}{" "}
          <Link href="/confidentialite" className="text-primary underline-offset-4 hover:underline">{t("politique de confidentialité", "privacy policy")}</Link> {t("et la", "and the")}{" "}
          <Link href="/cookies" className="text-primary underline-offset-4 hover:underline">{t("page cookies", "cookies page")}</Link>.
        </p>
      </LegalSection>

      <LegalSection title={t("10. Modifications et droit applicable", "10. Changes and governing law")}>
        <p>
          {t(
            "Nous pouvons modifier ces conditions. La date de mise à jour figure en haut de cette page. Pour une invitation déjà achetée, les conditions en vigueur au moment de l'achat continuent de s'appliquer.",
            "We may change these terms. The update date appears at the top of this page. For an invitation already purchased, the terms in force at the time of purchase continue to apply.",
          )}
        </p>
        <p>{t("Ces conditions sont régies par le droit de la République démocratique du Congo. En cas de litige, nous cherchons d'abord une solution à l'amiable avec vous.", "These terms are governed by the law of the Democratic Republic of the Congo. In the event of a dispute, we first seek an amicable solution with you.")}</p>
        <ContactLine />
      </LegalSection>
    </LegalPage>
  );
}
