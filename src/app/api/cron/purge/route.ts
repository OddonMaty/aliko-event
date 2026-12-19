import { timingSafeEqual } from "node:crypto";

import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { deletePhotos } from "@/lib/purge";
import { expireReservations } from "@/lib/reservations";
import { audit } from "@/lib/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH = 100;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Tâche quotidienne (Vercel Cron) : supprime les invitations dont la date d'expiration est passée,
 * avec leurs invités, réponses, mots doux, signalements et photos. Les commandes sont conservées
 * (obligations comptables).
 */
export async function GET(req: Request) {
  const t = await getT();
  if (!process.env.CRON_SECRET) return Response.json({ error: t("CRON_SECRET manquant", "CRON_SECRET missing") }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: t("Non autorisé", "Unauthorized") }, { status: 401 });

  const expired = await q<{ id: string; user_id: string }>`
    SELECT id, user_id FROM invitations
    WHERE expires_at IS NOT NULL AND expires_at < now()
    ORDER BY expires_at ASC LIMIT ${BATCH}`;

  const done: string[] = [];
  const failed: string[] = [];
  for (const inv of expired) {
    try {
      // Les photos d'abord : si leur suppression échoue, on garde l'invitation et on réessaie demain.
      await deletePhotos(inv.id);
      await q`DELETE FROM invitations WHERE id = ${inv.id}`;
      await audit(inv.user_id, "invitation.purged", "invitation", inv.id);
      done.push(inv.id);
    } catch (e) {
      console.error("[purge]", inv.id, e);
      failed.push(inv.id);
    }
  }

  // Brouillons jamais payés et laissés de côté depuis 30 jours (avec leurs photos).
  const staleDrafts = await q<{ id: string; user_id: string }>`
    SELECT id, user_id FROM invitations WHERE status = 'unpaid' AND updated_at < now() - interval '30 days' LIMIT ${BATCH}`;
  let staleDone = 0;
  for (const d of staleDrafts) {
    try {
      await deletePhotos(d.id);
      await q`DELETE FROM invitations WHERE id = ${d.id} AND status = 'unpaid'`;
      await audit(d.user_id, "invitation.draft_purged", "invitation", d.id);
      staleDone++;
    } catch (e) {
      console.error("[purge-draft]", d.id, e);
    }
  }

  // Compteurs anti-abus périmés.
  await q`DELETE FROM rate_limits WHERE window_start < now() - interval '2 days'`.catch(() => undefined);
  await q`DELETE FROM login_codes WHERE expires_at < now()`.catch(() => undefined);
  await q`DELETE FROM password_resets WHERE expires_at < now()`.catch(() => undefined);

  // Réservations (billets, trajets, chambres) non payées dans le délai.
  const expiredReservations = await expireReservations().catch(() => 0);

  await audit("cron", "cron.purge", undefined, undefined, { purged: done.length, failed: failed.length, expiredReservations, staleDrafts: staleDone });
  return Response.json({ purged: done.length, failed: failed.length, expiredReservations, remaining: expired.length === BATCH });
}
