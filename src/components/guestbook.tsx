"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";

import { useLang, useT } from "@/components/lang-provider";
import { Turnstile } from "@/components/turnstile";
import { localeOf } from "@/lib/i18n";
import type { Template } from "@/lib/templates";

export interface GuestbookMessage {
  id: string;
  name: string;
  message: string;
  created_at: string;
}

const fmtDate = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso));

export function Guestbook({
  slug,
  template,
  guest,
  initial,
}: {
  slug: string;
  template: Template;
  guest?: { token: string; name: string };
  initial: GuestbookMessage[];
}) {
  const t = useT();
  const lang = useLang();
  const p = template.palette;
  const [messages, setMessages] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState("");

  const field = { background: "transparent", color: p.fg, border: `1px solid ${p.accent}66` } as const;
  const inputCls = "w-full rounded-lg px-3.5 py-3 text-base outline-none placeholder:opacity-50 focus:ring-2";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await fetch("/api/guestbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          guestToken: guest?.token,
          name: guest ? guest.name : fd.get("name"),
          message: fd.get("message"),
          turnstile: token,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Envoi impossible", "Could not send"));
      setMessages((m) => [data.message as GuestbookMessage, ...m]);
      setSent(true);
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Envoi impossible", "Could not send"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="px-5 py-8 sm:px-6 sm:py-10" style={{ background: p.bg }}>
      <h2 className="mb-5 text-center text-2xl italic" style={{ fontFamily: template.fonts.display, color: p.fg }}>
        {t("Mots doux", "Guestbook")}
      </h2>

      <form onSubmit={submit} className="space-y-3">
        {!guest && <input name="name" required minLength={2} maxLength={60} placeholder={t("Votre nom", "Your name")} autoComplete="name" className={inputCls} style={field} />}
        <textarea
          name="message"
          required
          minLength={2}
          maxLength={280}
          rows={3}
          placeholder={t("Votre message pour les hôtes…", "Your message for the hosts…")}
          className={inputCls}
          style={field}
        />
        <Turnstile onToken={setToken} />
        {error && (
          <p role="alert" className="text-sm" style={{ color: "#f97066" }}>
            {error}
          </p>
        )}
        {sent && !error && (
          <p role="status" className="text-center text-sm" style={{ color: p.accent }}>
            {t("Votre message a été ajouté. Merci !", "Your message has been added. Thank you!")}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
          style={{ background: p.accent, color: p.bg }}
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {t("Laisser un message", "Leave a message")}
        </button>
      </form>

      {messages.length > 0 && (
        <>
          <p className="mt-8 mb-3 text-center text-[10px] tracking-[0.3em] uppercase" style={{ color: p.muted }}>
            {messages.length} {messages.length > 1 ? t("messages", "messages") : t("message", "message")}
          </p>
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className="rounded-xl p-4" style={{ background: p.surface, color: p.fg }}>
                <p className="text-sm italic" style={{ fontFamily: template.fonts.display }}>
                  « {m.message} »
                </p>
                <p className="mt-2 flex items-center justify-between text-[10px] tracking-[0.15em] uppercase" style={{ color: p.accent }}>
                  <span>{m.name}</span>
                  <span style={{ color: p.muted }}>{fmtDate(m.created_at, localeOf(lang))}</span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
