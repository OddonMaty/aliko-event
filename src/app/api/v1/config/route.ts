import { emailConfigured } from "@/lib/email";
import { handle, json } from "@/lib/http";
import { LANGS } from "@/lib/i18n";
import { ROLES } from "@/lib/roles";

export const dynamic = "force-dynamic";

/**
 * Configuration publique lue par l'application au démarrage (sans connexion) :
 * version de l'API, langues, devises, version minimale d'app acceptée.
 */
export const GET = handle(async () => {
  return json({
    apiVersion: 1,
    langs: LANGS,
    currencies: ["USD", "CDF"],
    roles: ROLES,
    minAppVersion: "1.0.0",
    features: { invitations: true, tickets: true, hotels: true, transport: false, emailCode: emailConfigured() },
  });
});
