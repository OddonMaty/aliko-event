import { NextResponse } from "next/server";

import { audit } from "@/lib/security";
import { reconcilePending, verifyWebhook } from "@/lib/saspay";

export const dynamic = "force-dynamic";

// Webhook SaaSpay. Signature HMAC-SHA256 vérifiée sur le corps BRUT (jamais re-sérialisé).
// Le payload ne contient pas notre référence de commande : il sert de signal, puis chaque session
// en attente est relue auprès de l'API SaaSpay avant toute validation (rien n'est cru sur parole).
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-webhook-signature"), req.headers.get("x-webhook-timestamp"))) {
    return NextResponse.json({ error: "signature invalide" }, { status: 403 });
  }
  const event = req.headers.get("x-webhook-event") ?? "";
  try {
    if (event === "transaction.success" || event === "transaction.failed" || event === "transaction.cancelled") {
      const n = await reconcilePending();
      await audit("system", "saspay.webhook", "payment", event, { paid: n }).catch(() => {});
    }
  } catch (e) {
    console.error("[saspay webhook]", e);
    return NextResponse.json({ error: "traitement impossible" }, { status: 500 }); // SaaSpay réessaiera
  }
  return NextResponse.json({ ok: true });
}
