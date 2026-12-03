import { q } from "@/lib/db";
import { appUrl } from "@/lib/utils";
import { sendPush } from "@/lib/push";
import { button, esc, layout, sendEmail } from "@/lib/email";
import { makeT, type Lang } from "@/lib/i18n";

export interface RsvpPayload {
  name: string;
  phone: string | null;
  email: string | null;
  attendance: "yes" | "no" | "maybe";
  partySize: number;
  message: string | null;
  drink: string | null;
}

/** Texte (français) stocké en base dans notifications.title : reste en français ; la page /notifications le retraduit à l'affichage. */
const ATT = { yes: "sera présent(e)", no: "ne pourra pas venir", maybe: "n'est pas sûr(e) de venir" } as const;
const ATT_EN = { yes: "will attend", no: "can't make it", maybe: "isn't sure about coming" } as const;
const ATT_LABEL_EN = { yes: "Attending", no: "Not attending", maybe: "Maybe" } as const;

async function owner(invitationId: string) {
  const r = await q<{ user_id: string; email: string; title: string | null; lang: string | null }>`
    SELECT i.user_id, u.email, i.content->>'title' AS title, u.lang
    FROM invitations i JOIN users u ON u.id = i.user_id WHERE i.id = ${invitationId}`;
  if (!r[0]) return undefined;
  // E-mail dans la langue du destinataire (le propriétaire de l'invitation), repli français.
  const lang: Lang = r[0].lang === "en" ? "en" : "fr";
  return { ...r[0], lang, title: r[0].title ?? makeT(lang)("Votre invitation", "Your invitation") };
}

/** Ne doit jamais faire échouer la réponse de l'invité : toute erreur est ignorée. */
export async function notifyRsvp(invitationId: string, rsvp: RsvpPayload, updated: boolean) {
  try {
    const o = await owner(invitationId);
    if (!o) return;
    const t = makeT(o.lang);
    const title = `${rsvp.name} ${ATT[rsvp.attendance]}`; // stocké en français
    const emailTitle = `${rsvp.name} ${t(ATT[rsvp.attendance], ATT_EN[rsvp.attendance])}`;
    await q`INSERT INTO notifications (user_id, invitation_id, kind, title, payload)
            VALUES (${o.user_id}, ${invitationId}, ${updated ? "rsvp_update" : "rsvp"}, ${title}, ${JSON.stringify(rsvp)}::jsonb)`;
    await sendPush(o.user_id);
    const row = (l: string, v: string | number | null) => (v ? `<tr><td style="padding:4px 12px 4px 0;color:#666">${l}</td><td><strong>${esc(String(v))}</strong></td></tr>` : "");
    await sendEmail(
      o.email,
      `${updated ? t("Réponse modifiée", "RSVP updated") : t("Nouvelle réponse", "New RSVP")} : ${rsvp.name} (${o.title})`,
      layout(emailTitle, `<p style="color:#666">${esc(o.title)}</p><table>${row(t("Nom", "Name"), rsvp.name)}${row(t("Réponse", "RSVP"), t(ATT[rsvp.attendance], ATT_EN[rsvp.attendance]))}${row(t("Personnes", "Guests"), rsvp.partySize)}${row(t("Téléphone", "Phone"), rsvp.phone)}${row("E-mail", rsvp.email)}${row(t("Boisson", "Drink"), rsvp.drink)}${row("Message", rsvp.message)}</table>${button(`${appUrl()}/notifications`, t("Voir toutes les réponses", "View all RSVPs"))}`, o.lang),
    );
  } catch {
    /* ignoré */
  }
}

export async function notifyGuestbook(invitationId: string, name: string, message: string) {
  try {
    const o = await owner(invitationId);
    if (!o) return;
    await q`INSERT INTO notifications (user_id, invitation_id, kind, title, payload)
            VALUES (${o.user_id}, ${invitationId}, 'guestbook', ${`${name} a laissé un mot doux`}, ${JSON.stringify({ name, message })}::jsonb)`;
    await sendPush(o.user_id);
  } catch {
    /* ignoré */
  }
}

export async function unreadCount(userId: string): Promise<number> {
  try {
    const r = await q<{ n: number }>`SELECT count(*)::int AS n FROM notifications WHERE user_id = ${userId} AND read_at IS NULL`;
    return r[0]?.n ?? 0;
  } catch {
    return 0;
  }
}
