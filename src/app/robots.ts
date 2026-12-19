import type { MetadataRoute } from "next";

import { appUrl } from "@/lib/utils";

// Seule la vitrine est indexée. Les invitations, les pages utilisées par l'app mobile (WebView), l'administration et l'API ne le sont jamais.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/i/", "/api/", "/admin", "/tableau-de-bord", "/acheter", "/billets", "/organisateur", "/hotels", "/modeles",
          "/evenements", "/notifications", "/connexion", "/inscription", "/reinitialiser", "/mot-de-passe-oublie", "/api/contact",
        ],
      },
    ],
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
