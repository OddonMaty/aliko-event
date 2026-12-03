"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";

import { useLang, useT } from "@/components/lang-provider";
import { Turnstile } from "@/components/turnstile";
import { td } from "@/lib/i18n";
import type { Template } from "@/lib/templates";

type Att = "yes" | "no" | "maybe";

interface Props {
  slug: string;
  template: Template;
  deadline?: string;
  /** Invité identifié par son lien personnel. */
  guest?: { token: string; name: string; partyType: "single" | "couple" };
  /** Réponse déjà enregistrée pour cet invité. */
  answered?: Att | null;
  /** Boissons proposées par l'organisateur (vide = pas de choix). */
  drinks?: string[];
}

export function RsvpForm({ slug, template, deadline, guest, answered = null, drinks = [] }: Props) {
  const t = useT();
  const lang = useLang();
  const p = template.palette;
  const [party, setParty] = useState<1 | 2>(1);
  const [attendance, setAttendance] = useState<Att>(answered ?? "yes");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Att | null>(answered);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");

  const field = {
    background: "transparent",
    color: p.fg,
    border: `1px solid ${p.accent}66`,
  } as const;
  const inputCls = "w-full rounded-lg px-3.5 py-3 text-base outline-none placeholder:opacity-50 focus:ring-2";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          guestToken: guest?.token,
          name: guest ? guest.name : fd.get("name"),
          phone: fd.get("phone") ?? "",
          attendance,
          partySize: attendance === "no" ? 1 : guest ? (guest.partyType === "couple" ? 2 : 1) : party,
          message: fd.get("message") ?? "",
          drink: attendance === "no" ? "" : String(fd.get("drink") ?? ""),
          turnstile: token,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Could not send"));
      setDone(attendance);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Envoi impossible", "Could not send"));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    const first = guest?.name.split(" ")[0];
    const text =
      done === "yes"
        ? t(`Présence confirmée. À très bientôt${first ? `, ${first}` : ""}.`, `Attendance confirmed. See you very soon${first ? `, ${first}` : ""}.`)
        : done === "no"
          ? t("Réponse enregistrée. Vous nous manquerez.", "Reply saved. You will be missed.")
          : t("Réponse enregistrée. Confirmez-nous dès que possible.", "Reply saved. Please confirm as soon as you can.");
    return (
      <section className="px-5 py-8 text-center sm:px-6 sm:py-10" style={{ background: p.bg }}>
        <h2 className="mb-5 text-2xl italic" style={{ fontFamily: template.fonts.display, color: p.fg }}>
          {t("Votre présence", "Your attendance")}
        </h2>
        <div className="rounded-2xl p-8" style={{ background: p.surface, color: p.fg }}>
          <span className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full" style={{ background: `${p.accent}26` }}>
            <Check className="size-5" style={{ color: p.accent }} />
          </span>
          <p className="text-lg" style={{ fontFamily: template.fonts.display }}>
            {text}
          </p>
          <button type="button" onClick={() => setDone(null)} className="mt-4 text-xs underline underline-offset-4" style={{ color: p.muted }}>
            {t("Modifier ma réponse", "Edit my reply")}
          </button>
        </div>
      </section>
    );
  }

  const opt = (v: Att, label: string) => (
    <button
      key={v}
      type="button"
      onClick={() => setAttendance(v)}
      aria-pressed={attendance === v}
      className="min-h-11 flex-1 rounded-full px-3 py-2.5 text-sm font-medium transition-colors active:scale-[0.98]"
      style={
        attendance === v
          ? { background: p.accent, color: p.bg, border: `1px solid ${p.accent}` }
          : { background: "transparent", color: p.fg, border: `1px solid ${p.accent}66` }
      }
    >
      {label}
    </button>
  );

  return (
    <section className="px-5 py-8 sm:px-6 sm:py-10" style={{ background: p.bg }}>
      <h2 className="mb-5 text-center text-2xl italic" style={{ fontFamily: template.fonts.display, color: p.fg }}>
        {t("Votre présence", "Your attendance")}
      </h2>
      <form onSubmit={submit} className="space-y-4 rounded-2xl p-4 sm:p-6" style={{ background: p.surface, color: p.fg }}>
        {deadline && (
          <p className="text-center text-xs" style={{ color: p.muted }}>
            {t("Merci de répondre avant le", "Please reply before")} {deadline.split("-").reverse().join("/")}
          </p>
        )}
        <div className="flex gap-2" role="group" aria-label={t("Votre réponse", "Your reply")}>
          {opt("yes", t("Je serai là", "I will be there"))}
          {opt("maybe", t("Peut-être", "Maybe"))}
          {opt("no", t("Absent", "Can't make it"))}
        </div>
        {guest ? (
          <p className="text-center text-sm" style={{ color: p.muted }}>
            {t("Réponse au nom de", "Replying as")} <span style={{ color: p.fg }}>{guest.name}</span>
          </p>
        ) : (
          <>
            <input name="name" required minLength={2} maxLength={80} placeholder={t("Votre nom complet", "Your full name")} autoComplete="name" className={inputCls} style={field} />
            <input name="phone" type="tel" maxLength={30} placeholder={t("Téléphone (optionnel)", "Phone (optional)")} autoComplete="tel" className={inputCls} style={field} />
          </>
        )}
        {attendance !== "no" && !guest && (
          <div role="radiogroup" aria-label={t("Vous venez", "You are coming")} className="grid grid-cols-2 gap-2">
            {([[1, t("Seul(e)", "Alone")], [2, t("En couple", "As a couple")]] as const).map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={party === v}
                onClick={() => setParty(v)}
                className="min-h-11 rounded-lg px-3 text-sm font-medium transition-colors"
                style={party === v ? { background: p.accent, color: p.bg, border: `1px solid ${p.accent}` } : field}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        {attendance !== "no" && guest && (
          <p className="text-center text-sm" style={{ color: p.muted }}>
            {guest.partyType === "couple" ? t("Votre invitation est valable pour deux personnes.", "Your invitation is valid for two people.") : t("Votre invitation est personnelle.", "Your invitation is personal.")}
          </p>
        )}
        {attendance !== "no" && drinks.length > 0 && (
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>{t("Boisson souhaitée", "Preferred drink")}</span>
            <select name="drink" defaultValue="" className="min-h-11 min-w-0 max-w-[60%] rounded-lg px-3 py-2 text-base" style={{ ...field, background: p.surface }}>
              <option value="">{t("Pas de préférence", "No preference")}</option>
              {drinks.map((d) => (
                <option key={d} value={d}>
                  {td(lang, d)}
                </option>
              ))}
            </select>
          </label>
        )}
        <textarea name="message" rows={2} maxLength={300} placeholder={t("Un message privé pour les hôtes (optionnel)", "A private message for the hosts (optional)")} className={inputCls} style={field} />
        <Turnstile onToken={setToken} />
        {error && (
          <p role="alert" className="text-sm" style={{ color: "#f97066" }}>
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          style={{ background: p.accent, color: p.bg }}
        >
          {loading && <Loader2 className="size-4 animate-spin" />}
          {t("Envoyer ma réponse", "Send my reply")}
        </button>
      </form>
    </section>
  );
}
