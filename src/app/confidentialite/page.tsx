import type { Metadata } from "next";
import Link from "next/link";

import { ContactLine, LegalPage, LegalSection } from "@/components/legal-page";
import { getT } from "@/lib/i18n-server";
import { getSettings } from "@/lib/settings";
import { COMPANY_ADDRESS, COMPANY_NAME } from "@/lib/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Politique de confidentialité", "Privacy policy") };
}

export default async function PrivacyPage() {
  const t = await getT();
  const grace = (await getSettings()).retention.graceDays;
  return (
    <LegalPage
      current="/confidentialite"
      title={t("Confidentialité", "Privacy")}
      intro={t(
        "Nous collectons le minimum de données nécessaire pour faire fonctionner vos invitations. Nous ne vendons aucune donnée et nous n'affichons aucune publicité.",
        "We collect the minimum data needed to run your invitations. We do not sell any data and we do not display any advertising.",
      )}
    >
      <LegalSection title={t("Qui est responsable de vos données", "Who is responsible for your data")}>
        <p>
          {COMPANY_NAME}
          {COMPANY_ADDRESS ? `, ${COMPANY_ADDRESS},` : ""}{" "}
          {t(
            "est responsable du traitement des données collectées par Aliko Event. Pour les noms et les réponses de vos invités, l'organisateur de l'événement et Aliko Event en partagent la responsabilité : l'organisateur décide quels invités il ajoute, nous hébergeons et protégeons ces données.",
            "is responsible for processing the data collected by Aliko Event. For the names and replies of your guests, the event organizer and Aliko Event share responsibility: the organizer decides which guests to add, and we host and protect this data.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Les données que nous collectons", "The data we collect")}>
        <ul>
          <li>
            <strong>{t("Votre compte :", "Your account:")}</strong>{" "}
            {t(
              "nom, e-mail, téléphone (facultatif) et mot de passe. Le mot de passe est enregistré sous forme chiffrée irréversible, jamais en clair.",
              "name, email, phone (optional) and password. The password is stored in irreversibly hashed form, never in plain text.",
            )}
          </li>
          <li>
            <strong>{t("Vos commandes :", "Your orders:")}</strong>{" "}
            {t(
              "formule, montant, devise, moyen de paiement, référence de commande et, pour Mobile Money, le numéro utilisé pour la demande de paiement. Nous ne voyons ni ne conservons les numéros de carte bancaire : la saisie se fait chez le prestataire de paiement.",
              "plan, amount, currency, payment method, order reference and, for Mobile Money, the number used for the payment request. We neither see nor store bank card numbers: they are entered with the payment provider.",
            )}
          </li>
          <li>
            <strong>{t("Votre invitation :", "Your invitation:")}</strong> {t("textes, date, lieu, programme, photos, boissons proposées.", "text, date, venue, schedule, photos, drinks offered.")}
          </li>
          <li>
            <strong>{t("Vos invités nommés :", "Your named guests:")}</strong>{" "}
            {t(
              "le nom que vous saisissez, un jeton personnel (qui compose son lien et son QR code) et l'heure d'entrée si vous scannez les pass.",
              "the name you enter, a personal token (which makes up their link and QR code) and the entry time if you scan the passes.",
            )}
          </li>
          <li>
            <strong>{t("Les réponses d'un invité :", "A guest's replies:")}</strong>{" "}
            {t(
              "nom, présence, nombre de personnes, boisson choisie, téléphone et e-mail (facultatifs) et message privé aux hôtes.",
              "name, attendance, number of people, chosen drink, phone and email (optional) and a private message to the hosts.",
            )}
          </li>
          <li>
            <strong>{t("Les « mots doux » :", "The \"messages\":")}</strong>{" "}
            {t("le nom et le message qu'un invité laisse sur l'invitation.", "the name and message a guest leaves on the invitation.")}
          </li>
          <li>
            <strong>{t("Données de sécurité :", "Security data:")}</strong>{" "}
            {t(
              "une empreinte chiffrée de l'adresse IP (pas l'adresse elle-même), utilisée pour limiter les abus et les fraudes, et un journal des actions sensibles (création d'une commande, publication, signalement).",
              "a hashed fingerprint of the IP address (not the address itself), used to limit abuse and fraud, and a log of sensitive actions (order creation, publication, reports).",
            )}
          </li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Pourquoi nous les utilisons", "Why we use it")}>
        <ul>
          <li>{t("Fournir le service que vous avez acheté : créer, publier et gérer votre invitation, recevoir les réponses.", "To provide the service you bought: create, publish and manage your invitation, and receive replies.")}</li>
          <li>{t("Traiter votre paiement et prévenir les fraudes.", "To process your payment and prevent fraud.")}</li>
          <li>{t("Protéger le service contre les abus : messages indésirables, usurpation, liens malveillants.", "To protect the service against abuse: spam, impersonation, malicious links.")}</li>
          <li>{t("Respecter nos obligations légales et comptables.", "To meet our legal and accounting obligations.")}</li>
        </ul>
        <p>{t("Nous ne faisons ni profilage, ni publicité ciblée, et nous ne revendons aucune donnée.", "We do no profiling and no targeted advertising, and we do not resell any data.")}</p>
      </LegalSection>

      <LegalSection title={t("Qui peut voir quoi", "Who can see what")}>
        <ul>
          <li>{t("Les réponses de vos invités ne sont visibles que par vous.", "Your guests' replies are visible only to you.")}</li>
          <li>{t("Les « mots doux » sont visibles par les personnes qui ont le lien de l'invitation. Vous pouvez en masquer.", "The \"messages\" are visible to people who have the invitation link. You can hide some of them.")}</li>
          <li>{t("Le lien d'une invitation est impossible à deviner et n'est pas référencé par les moteurs de recherche. Toute personne à qui vous le transmettez peut toutefois l'ouvrir.", "An invitation link is impossible to guess and is not indexed by search engines. However, anyone you send it to can open it.")}</li>
          <li>{t("Le lien personnel d'un invité affiche son prénom. Ne le diffusez qu'à cette personne.", "A guest's personal link shows their first name. Only share it with that person.")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Avec qui nous partageons des données", "Who we share data with")}>
        <p>{t("Nous faisons appel à des prestataires techniques qui traitent des données pour notre compte :", "We use technical providers who process data on our behalf:")}</p>
        <ul>
          <li>
            <strong>Vercel</strong> {t(": hébergement du site et stockage des photos.", ": site hosting and photo storage.")}
          </li>
          <li>
            <strong>Neon</strong> {t(": base de données.", ": database.")}
          </li>
          <li>
            <strong>SaaSpay</strong> {t(": paiement par Mobile Money et par carte.", ": payment by Mobile Money and by card.")}
          </li>
          <li>
            <strong>Cloudflare Turnstile</strong> {t(": vérification anti-robots sur les formulaires, lorsqu'elle est activée.", ": anti-bot verification on forms, when enabled.")}
          </li>
          <li>
            <strong>Google Maps</strong> {t(": affichage de la carte du lieu, uniquement si l'invité clique sur « Afficher la carte ».", ": display of the venue map, only if the guest clicks \"Show map\".")}
          </li>
        </ul>
        <p>
          {t(
            "Ces prestataires peuvent héberger des données hors de la République démocratique du Congo, notamment en Europe et aux États-Unis. Nous ne leur transmettons que ce qui est nécessaire à leur mission.",
            "These providers may host data outside the Democratic Republic of the Congo, notably in Europe and the United States. We only send them what is necessary for their task.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Combien de temps nous les gardons", "How long we keep it")}>
        <ul>
          <li>{t("Votre compte : tant qu'il est actif, ou jusqu'à votre demande de suppression.", "Your account: as long as it is active, or until you ask for it to be deleted.")}</li>
          <li>{t("Vos commandes : pendant la durée exigée par nos obligations comptables.", "Your orders: for the period required by our accounting obligations.")}</li>
          <li>{t(`Votre invitation, vos invités, leurs réponses, les mots doux et les photos : supprimés automatiquement à la fin du jour de l'événement${grace > 0 ? `, plus ${grace} jour${grace > 1 ? "s" : ""}` : ""} (minuit, heure de Kinshasa), et plus tôt sur simple demande. Cette suppression est définitive.`, `Your invitation, guests, their replies, messages and photos: deleted automatically at the end of the day of the event${grace > 0 ? `, plus ${grace} day${grace > 1 ? "s" : ""}` : ""} (midnight, Kinshasa time), and earlier on simple request. This deletion is permanent.`)}</li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Vos droits", "Your rights")}>
        <p>
          {t(
            "Vous pouvez demander à accéder à vos données, les corriger, les supprimer, vous opposer à leur usage ou en obtenir une copie. Si vous êtes invité et que vous souhaitez effacer votre réponse ou votre nom, écrivez-nous ou contactez l'organisateur. Pour exercer ces droits, indiquez l'e-mail de votre compte ou le lien de l'invitation concernée. Vous pouvez aussi supprimer votre compte vous-même depuis l'application (Profil, Paramètres) ; la page « Suppression du compte » explique ce qui est effacé et ce qui est conservé.",
            "You can ask to access your data, correct it, delete it, object to its use or obtain a copy of it. If you are a guest and want your reply or your name erased, write to us or contact the organizer. To exercise these rights, provide your account email or the link to the invitation concerned. You can also delete your account yourself from the app (Profile, Settings); the \"Account deletion\" page explains what is erased and what is kept.",
          )}
        </p>
        <ContactLine />
      </LegalSection>

      <LegalSection title={t("Sécurité", "Security")}>
        <p>
          {t(
            "Les échanges sont chiffrés (HTTPS). Les mots de passe sont chiffrés de façon irréversible. Les liens d'invitation et de pass sont générés au hasard. Les envois de formulaires sont limités pour bloquer les abus, et les photos sont vérifiées avant d'être acceptées. Aucun système n'est infaillible : si une faille touchait vos données, nous vous le dirions.",
            "Communications are encrypted (HTTPS). Passwords are irreversibly hashed. Invitation and pass links are randomly generated. Form submissions are rate-limited to block abuse, and photos are checked before being accepted. No system is infallible: if a breach affected your data, we would tell you.",
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("Mineurs", "Minors")}>
        <p>{t("Aliko Event s'adresse aux adultes. Nous ne collectons pas sciemment de données sur des personnes de moins de 18 ans qui créeraient un compte seules.", "Aliko Event is intended for adults. We do not knowingly collect data about people under 18 who create an account on their own.")}</p>
      </LegalSection>

      <LegalSection title={t("Cookies et changements", "Cookies and changes")}>
        <p>
          {t("Les cookies sont décrits sur la", "Cookies are described on the")}{" "}
          <Link href="/cookies" className="text-primary underline-offset-4 hover:underline">{t("page cookies", "cookies page")}</Link>
          {t(". Si nous modifions cette politique, la date en haut de page change.", ". If we change this policy, the date at the top of the page changes.")}
        </p>
      </LegalSection>
    </LegalPage>
  );
}
