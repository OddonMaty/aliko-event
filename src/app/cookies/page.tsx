import type { Metadata } from "next";

import { ContactLine, LegalPage, LegalSection } from "@/components/legal-page";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Cookies", "Cookies") };
}

export default async function CookiesPage() {
  const t = await getT();
  return (
    <LegalPage
      current="/cookies"
      title={t("Cookies", "Cookies")}
      intro={t(
        "Aliko Event n'utilise ni cookie publicitaire ni outil de mesure d'audience. Voici ce qui est stocké sur votre appareil, et pourquoi.",
        "Aliko Event uses no advertising cookies and no audience measurement tools. Here is what is stored on your device, and why.",
      )}
    >
      <LegalSection title={t("Ce que nous stockons", "What we store")}>
        <ul>
          <li>
            <strong>{t("Cookie de connexion (aliko_session).", "Login cookie (aliko_session).")}</strong>{" "}
            {t(
              "Il vous garde connecté à votre compte. Il est réservé à Aliko Event, invisible pour les scripts du navigateur, et dure 30 jours. Sans lui, vous ne pouvez pas vous connecter. Il ne demande pas votre accord car il est indispensable au service.",
              "It keeps you signed in to your account. It is reserved for Aliko Event, invisible to browser scripts, and lasts 30 days. Without it, you cannot sign in. It does not require your consent because it is essential to the service.",
            )}
          </li>
          <li>
            <strong>{t("Préférence d'affichage (theme).", "Display preference (theme).")}</strong>{" "}
            {t(
              "Elle retient votre choix entre le mode sombre et le mode clair. Elle reste sur votre appareil.",
              "It remembers your choice between dark mode and light mode. It stays on your device.",
            )}
          </li>
          <li>
            <strong>{t("Avis cookies (aliko-cookie-notice).", "Cookie notice (aliko-cookie-notice).")}</strong>{" "}
            {t(
              "Elle retient que vous avez lu l'information sur les cookies, pour ne pas vous la montrer à chaque visite.",
              "It remembers that you have read the cookie information, so we do not show it to you on every visit.",
            )}
          </li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Ce qui vient de services tiers", "What comes from third-party services")}>
        <ul>
          <li>
            <strong>Cloudflare Turnstile.</strong>{" "}
            {t(
              "Sur les formulaires protégés (inscription, connexion, confirmation de présence), un contrôle anti-robots peut s'exécuter et déposer des données techniques, selon la politique de Cloudflare.",
              "On protected forms (sign-up, sign-in, RSVP), an anti-bot check may run and store technical data, according to Cloudflare's policy.",
            )}
          </li>
          <li>
            <strong>Google Maps.</strong>{" "}
            {t(
              "La carte du lieu n'est chargée que si vous cliquez sur « Afficher la carte ». Google peut alors déposer ses propres cookies, selon sa politique. Si vous ne cliquez pas, rien n'est envoyé à Google.",
              "The venue map is only loaded if you click \"Show map\". Google may then set its own cookies, according to its policy. If you do not click, nothing is sent to Google.",
            )}
          </li>
          <li>
            <strong>FlexPay.</strong>{" "}
            {t(
              "Lors d'un paiement par carte, vous quittez Aliko Event pour la page sécurisée du prestataire, qui applique ses propres règles.",
              "When paying by card, you leave Aliko Event for the provider's secure page, which applies its own rules.",
            )}
          </li>
        </ul>
      </LegalSection>

      <LegalSection title={t("Ce que nous n'utilisons pas", "What we do not use")}>
        <p>{t("Aucun cookie de publicité, aucun suivi entre sites, aucun outil de statistiques de visite.", "No advertising cookies, no cross-site tracking, no visitor statistics tools.")}</p>
      </LegalSection>

      <LegalSection title={t("Les gérer", "Managing them")}>
        <p>
          {t(
            "Vous pouvez supprimer ou bloquer les cookies dans les réglages de votre navigateur. Bloquer le cookie de connexion vous empêchera d'accéder à votre compte ; les invités, eux, peuvent consulter une invitation et répondre sans aucun cookie de notre part.",
            "You can delete or block cookies in your browser settings. Blocking the login cookie will prevent you from accessing your account; guests, however, can view an invitation and reply without any cookie from us.",
          )}
        </p>
        <ContactLine />
      </LegalSection>
    </LegalPage>
  );
}
