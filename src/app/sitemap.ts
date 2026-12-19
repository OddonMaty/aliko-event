import type { MetadataRoute } from "next";

import { appUrl } from "@/lib/utils";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  return ["", "/fonctionnalites", "/partenaires", "/contact", "/telecharger", "/cgu", "/confidentialite", "/remboursement", "/cookies"].map((p) => ({ url: `${base}${p}` }));
}
