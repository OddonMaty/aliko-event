"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";

import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/components/lang-provider";

export function PasswordForm({ mode, token }: { mode: "forgot" | "reset"; token?: string }) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [captcha, setCaptcha] = useState("");
  const forgot = mode === "forgot";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const payload = forgot ? { email: String(fd.get("email")), turnstile: captcha } : { token, password: String(fd.get("password")) };
    try {
      const res = await fetch(`/api/auth/${forgot ? "forgot" : "reset"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Une erreur est survenue", "Something went wrong"));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Une erreur est survenue", "Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl"><MailCheck className="text-primary size-6" />{forgot ? t("Vérifiez votre boîte mail", "Check your inbox") : t("Mot de passe modifié", "Password changed")}</CardTitle>
          <CardDescription>
            {forgot ? t("Si un compte existe avec cette adresse, un lien de réinitialisation vient d'être envoyé. Il est valable 1 heure.", "If an account exists with this address, a reset link has just been sent. It is valid for 1 hour.") : t("Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.", "You can now sign in with your new password.")}
          </CardDescription>
        </CardHeader>
        <CardContent><Button asChild className="w-full"><Link href="/connexion">{t("Aller à la connexion", "Go to sign in")}</Link></Button></CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl">{forgot ? t("Mot de passe oublié", "Forgot password") : t("Nouveau mot de passe", "New password")}</CardTitle>
        <CardDescription>{forgot ? t("Indiquez votre e-mail : nous vous envoyons un lien pour en choisir un nouveau.", "Enter your email: we will send you a link to choose a new one.") : t("Choisissez un mot de passe d'au moins 8 caractères.", "Choose a password of at least 8 characters.")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {forgot ? (
            <>
              <div className="space-y-2"><Label htmlFor="email">{t("Email", "Email")}</Label><Input id="email" name="email" type="email" autoComplete="email" required /></div>
              <Turnstile onToken={setCaptcha} />
            </>
          ) : (
            <div className="space-y-2"><Label htmlFor="password">{t("Nouveau mot de passe", "New password")}</Label><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} /></div>
          )}
          {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" />}{forgot ? t("Envoyer le lien", "Send link") : t("Enregistrer", "Save")}</Button>
          <p className="text-muted-foreground text-center text-sm"><Link href="/connexion" className="text-primary underline-offset-4 hover:underline">{t("Retour à la connexion", "Back to sign in")}</Link></p>
        </form>
      </CardContent>
    </Card>
  );
}
