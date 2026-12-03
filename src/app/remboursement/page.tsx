import type { Metadata } from "next";

import { ContactLine, LegalPage, LegalSection } from "@/components/legal-page";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Politique de remboursement", "Refund policy") };
}

export default async function RefundPage() {
  const t = await getT();
  return (
    <LegalPage
      current="/remboursement"
      title={t("Remboursement", "Refunds")}
      intro={t(
        "Une invitation numérique est livrée tout de suite après le paiement. Voici dans quels cas nous vous remboursons, et comment en faire la demande.",
        "A digital invitation is delivered right after payment. Here is when we refund you, and how to request it.",
      )}
    >
      <LegalSection title={t("Quand nous remboursons", "When we refund")}>
        <p>{t("Vous êtes remboursé intégralement dans les cas suivants :", "You are refunded in full in the following cases:")}</p>
        <ul>
          <li>
            <strong>{t("Paiement sans activation.", "Payment without activation.")}</strong>{" "}
            {t(
              "Votre paiement a été prélevé mais votre invitation n'a pas été activée, et nous ne pouvons pas régler le problème sous 48 heures.",
              "Your payment was charged but your invitation was not activated, and we cannot fix the problem within 48 hours.",
            )}
          </li>
          <li>
            <strong>{t("Double paiement.", "Double payment.")}</strong> {t("Vous avez payé deux fois la même commande.", "You paid twice for the same order.")}
          </li>
          <li>
            <strong>{t("Changement d'avis rapide.", "Quick change of mind.")}</strong>{" "}
            {t(
              "Vous demandez le remboursement dans les 7 jours suivant l'achat, et votre invitation n'a pas encore été publiée.",
              "You request the refund within 7 days of purchase, and your invitation has not been published yet.",
            )}
          </li>
          <li>
            <strong>{t("Service non conforme.", "Non-conforming service.")}</strong>{" "}
            {t(
              "Le service ne fonctionne pas comme décrit au moment de l'achat, et nous ne parvenons pas à le corriger.",
              "The service does not work as described at the time of purchase, and we are unable to fix it.",
            )}
          </li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Quand nous ne remboursons pas", "When we do not refund")}>
        <ul>
          <li>{t("Une fois l'invitation publiée, sauf paiement sans activation, double paiement ou service non conforme.", "Once the invitation is published, except for payment without activation, double payment or non-conforming service.")}</li>
          <li>{t("Si l'invitation a été suspendue parce qu'elle enfreint les conditions d'utilisation.", "If the invitation was suspended because it breaks the terms of use.")}</li>
          <li>{t("Si vous avez saisi une mauvaise information (date, lieu, nom). Vous pouvez la corriger gratuitement, autant de fois que nécessaire.", "If you entered incorrect information (date, venue, name). You can correct it for free, as many times as needed.")}</li>
        </ul>
        <p>
          {t(
            "Si votre événement est reporté ou déplacé, modifiez la date et le lieu dans votre invitation : le même lien reste valable et la durée de mise en ligne suit la nouvelle date.",
            "If your event is postponed or moved, change the date and venue in your invitation: the same link remains valid and the time it stays online follows the new date.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Comment demander un remboursement", "How to request a refund")}>
        <p>{t("Envoyez-nous un message avec :", "Send us a message with:")}</p>
        <ul>
          <li>{t("la référence de votre commande (elle commence par AE-) ;", "your order reference (it starts with AE-);")}</li>
          <li>{t("le nom et l'e-mail de votre compte ;", "the name and email of your account;")}</li>
          <li>{t("le motif de votre demande.", "the reason for your request.")}</li>
        </ul>
        <p>{t("Nous répondons sous 5 jours ouvrés.", "We reply within 5 business days.")}</p>
        <ContactLine />
      </LegalSection>

      <LegalSection title={t("Comment vous êtes remboursé", "How you are refunded")}>
        <ul>
          <li>{t("Le remboursement se fait par le même moyen que le paiement : le même numéro Mobile Money, ou la même carte bancaire.", "The refund is made by the same method as the payment: the same Mobile Money number, or the same bank card.")}</li>
          <li>{t("Il est effectué dans la devise que vous avez payée.", "It is made in the currency you paid in.")}</li>
          <li>{t("Le délai de réception dépend de votre opérateur ou de votre banque, en général entre 7 et 14 jours après notre accord.", "The time to receive it depends on your operator or bank, generally between 7 and 14 days after our approval.")}</li>
          <li>{t("Après un remboursement, l'invitation concernée est désactivée.", "After a refund, the invitation concerned is deactivated.")}</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
