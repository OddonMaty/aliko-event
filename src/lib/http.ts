import { ZodError } from "zod";
import { audit, errorCode, HttpError } from "./security";
import { td } from "./i18n";
import { getT } from "./i18n-server";

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(data, { status, headers });
}

type Handler = (
  req: Request,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: { params: Promise<any> },
) => Promise<Response>;

/** Enveloppe de route : transforme les erreurs en réponses JSON propres. */
export function handle(fn: Handler): Handler {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code ?? errorCode(e.status) }, e.status);
      if (e instanceof ZodError) {
        const t = await getT();
        const msg = e.issues[0]?.message;
        return json({ error: msg ? td(t.lang, msg) : t("Données invalides", "Invalid data"), code: "invalid_request" }, 400);
      }
      console.error("[api]", e);
      let path = "";
      try { path = new URL(req.url).pathname; } catch { /* ignoré */ }
      await audit(null, "error.api", "route", path, { message: (e instanceof Error ? e.message : String(e)).slice(0, 300), method: req.method });
      const t = await getT();
      return json({ error: t("Une erreur est survenue. Réessayez.", "Something went wrong. Please try again."), code: "server_error" }, 500);
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    const t = await getT();
    throw new HttpError(400, t("Requête invalide", "Invalid request"));
  }
}
