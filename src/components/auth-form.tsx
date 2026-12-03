"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { CodeLogin } from "@/components/code-login";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/components/lang-provider";

const noticeOf = (t: ReturnType<typeof useT>): Record<string, string> => ({
  "google-annule": t("Connexion Google annulée. Réessayez.", "Google sign-in cancelled. Please try again."),
  "google-echec": t("La connexion avec Google a échoué. Réessayez ou utilisez votre e-mail.", "Google sign-in failed. Try again or use your email."),
  "google-indisponible": t("La connexion avec Google n'est pas encore disponible.", "Google sign-in is not available yet."),
  "compte-suspendu": t("Ce compte est suspendu. Contactez le support.", "This account is suspended. Please contact support."),
  "trop-de-tentatives": t("Trop de tentatives. Réessayez dans quelques minutes.", "Too many attempts. Please try again in a few minutes."),
});

export function AuthForm({ mode, next, google, notice }: { mode: "login" | "register"; next?: string; google?: boolean; notice?: string }) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(notice ? (noticeOf(t)[notice] ?? "") : "");
  const [token, setToken] = useState("");
  const [useCode, setUseCode] = useState(false);
  const isRegister = mode === "register";
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, string> = Object.fromEntries(
      [...fd.entries()].map(([k, v]) => [k, String(v)]),
    );
    payload.turnstile = token;
    if (next) payload.next = next;
    try {
      const res = await fetch(`/api/auth/${isRegister ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Une erreur est survenue", "Something went wrong"));
      window.location.href = data.next ?? "/tableau-de-bord";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Une erreur est survenue", "Something went wrong"));
      setLoading(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{isRegister ? t("Créer votre compte", "Create your account") : t("Connexion", "Sign in")}</CardTitle>
        <CardDescription>
          {isRegister
            ? t("Un compte pour retrouver vos invitations et suivre les réponses.", "An account to find your invitations and track replies.")
            : t("Retrouvez vos invitations et les réponses de vos invités.", "Find your invitations and your guests' replies.")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {google && !(useCode && !isRegister) && (
          <>
            <Button asChild variant="outline" className="w-full">
              <a href={`/api/auth/google/start${next ? `?next=${encodeURIComponent(next)}` : ""}`}>
                <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
                  <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
                  <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.8V6.5H1.4a12 12 0 0 0 0 11l4-3.1z" />
                  <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.5l4 3.1C6.3 6.9 8.9 4.8 12 4.8z" />
                </svg>
                {t("Continuer avec Google", "Continue with Google")}
              </a>
            </Button>
            <div className="text-muted-foreground my-4 flex items-center gap-3 text-xs">
              <span className="bg-border h-px flex-1" />{t("ou", "or")}<span className="bg-border h-px flex-1" />
            </div>
          </>
        )}
        {!isRegister && useCode ? (
          <CodeLogin next={next} onBack={() => setUseCode(false)} />
        ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {isRegister && (
            <div className="space-y-2">
              <Label htmlFor="name">{t("Nom complet", "Full name")}</Label>
              <Input id="name" name="name" autoComplete="name" required minLength={2} maxLength={80} />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          {isRegister && (
            <div className="space-y-2">
              <Label htmlFor="phone">{t("Téléphone (optionnel)", "Phone (optional)")}</Label>
              <Input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="0990000000" />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="password">{t("Mot de passe", "Password")}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              required
              minLength={isRegister ? 8 : 1}
            />
            {isRegister ? (
              <p className="text-muted-foreground text-xs">{t("8 caractères minimum.", "At least 8 characters.")}</p>
            ) : (
              <Link href="/mot-de-passe-oublie" className="text-primary inline-block py-1 text-xs underline-offset-4 hover:underline">{t("Mot de passe oublié ?", "Forgot password?")}</Link>
            )}
          </div>
          <Turnstile onToken={setToken} />
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          {isRegister && (
            <p className="text-muted-foreground text-xs leading-relaxed">
              {t("En créant un compte, vous acceptez les", "By creating an account, you accept the")}{" "}
              <Link href="/cgu" className="text-primary underline-offset-4 hover:underline">
                {t("conditions d'utilisation", "terms of use")}
              </Link>{" "}
              {t("et la", "and the")}{" "}
              <Link href="/confidentialite" className="text-primary underline-offset-4 hover:underline">
                {t("politique de confidentialité", "privacy policy")}
              </Link>
              .
            </p>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            {isRegister ? t("Créer mon compte", "Create my account") : t("Se connecter", "Sign in")}
          </Button>
          {!isRegister && (
            <Button type="button" variant="outline" className="w-full" onClick={() => setUseCode(true)}>
              {t("Recevoir un code par e-mail", "Get a code by email")}
            </Button>
          )}
          <p className="text-muted-foreground text-center text-sm">
            {isRegister ? (
              <>
                {t("Déjà un compte ?", "Already have an account?")}{" "}
                <Link href={`/connexion${nextQuery}`} className="text-primary underline-offset-4 hover:underline">
                  {t("Connexion", "Sign in")}
                </Link>
              </>
            ) : (
              <>
                {t("Pas encore de compte ?", "No account yet?")}{" "}
                <Link href={`/inscription${nextQuery}`} className="text-primary underline-offset-4 hover:underline">
                  {t("Créer un compte", "Create an account")}
                </Link>
              </>
            )}
          </p>
        </form>
        )}
      </CardContent>
    </Card>
  );
}
