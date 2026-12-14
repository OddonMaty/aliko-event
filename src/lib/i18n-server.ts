import { cookies, headers } from "next/headers";

import { isLang, LANG_COOKIE, makeT, type Lang, type T } from "@/lib/i18n";

/** Langue de la requête : cookie choisi par la personne, sinon langue du navigateur, sinon français. */
export async function getLang(): Promise<Lang> {
  try {
    const c = (await cookies()).get(LANG_COOKIE)?.value;
    if (isLang(c)) return c;
    const al = (await headers()).get("accept-language") ?? "";
    return /^\s*sw\b/i.test(al) ? "sw" : /^\s*en\b/i.test(al) ? "en" : "fr";
  } catch {
    return "fr";
  }
}

export async function getT(): Promise<T & { lang: Lang }> {
  const lang = await getLang();
  const t = makeT(lang);
  return Object.assign((fr: string, en: string) => t(fr, en), { lang });
}
