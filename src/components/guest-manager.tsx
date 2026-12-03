"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, MessageCircle, Plus, ScanLine, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { CopyButton } from "@/components/copy-button";
import { useT } from "@/components/lang-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { T } from "@/lib/i18n";

export interface GuestItem {
  id: string;
  name: string;
  token: string;
  attendance: "yes" | "no" | "maybe" | null;
  checkedIn: boolean;
  partyType: "single" | "couple";
}

const statusOf = (t: T): Record<NonNullable<GuestItem["attendance"]> | "none", { label: string; variant: "success" | "destructive" | "secondary" | "outline" }> => ({
  yes: { label: t("Présent", "Attending"), variant: "success" },
  no: { label: t("Absent", "Not attending"), variant: "destructive" },
  maybe: { label: t("Peut-être", "Maybe"), variant: "secondary" },
  none: { label: t("Sans réponse", "No reply"), variant: "outline" },
});

interface Props {
  invitationId: string;
  slug: string;
  title: string;
  baseUrl: string;
  published: boolean;
  cap: number;
  scannerHref?: string;
  guests: GuestItem[];
}

export function GuestManager({ invitationId, slug, title, baseUrl, published, cap, scannerHref, guests }: Props) {
  const t = useT();
  const STATUS = statusOf(t);
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [partyType, setPartyType] = useState<"single" | "couple">("single");
  const [removing, setRemoving] = useState<string | null>(null);

  async function add() {
    const names = text.split(/\r?\n|,|;/).map((n) => n.trim()).filter(Boolean);
    if (names.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/invitations/${invitationId}/guests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names, partyType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? t("Ajout impossible", "Could not add guests"));
      toast.success(t(`${data.added} invité(s) ajouté(s)`, `${data.added} guest(s) added`));
      setText("");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Ajout impossible", "Could not add guests"));
    } finally {
      setBusy(false);
    }
  }

  async function setType(id: string, next: "single" | "couple") {
    try {
      const res = await fetch(`/api/invitations/${invitationId}/guests`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId: id, partyType: next }),
      });
      if (!res.ok) throw new Error(t("Modification impossible", "Could not update"));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Modification impossible", "Could not update"));
    }
  }

  async function remove(id: string) {
    setRemoving(id);
    try {
      const res = await fetch(`/api/invitations/${invitationId}/guests?guestId=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(t("Suppression impossible", "Could not remove"));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("Suppression impossible", "Could not remove"));
    } finally {
      setRemoving(null);
    }
  }

  const linkFor = (g: GuestItem) => `${baseUrl}/i/${slug}?g=${g.token}`;
  const whatsappFor = (g: GuestItem) =>
    `https://wa.me/?text=${encodeURIComponent(`${t(`Bonjour ${g.name}, vous êtes invité(e) : ${title}`, `Hello ${g.name}, you are invited: ${title}`)}\n${linkFor(g)}`)}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Vos invités", "Your guests")}</CardTitle>
        <CardDescription>
          {t(
            "Ajoutez vos invités : chacun reçoit un lien personnel (son prénom s'affiche dans l'invitation) et un pass QR individuel.",
            "Add your guests: each one gets a personal link (their name appears in the invitation) and an individual QR pass.",
          )}{" "}
          {guests.length} / {cap} {t("invités", "guests")}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="guest-names">{t("Noms des invités (un par ligne)", "Guest names (one per line)")}</Label>
          <Textarea
            id="guest-names"
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("Julie Mbuyi\nFamille Kasongo\nPasteur Daniel", "Julie Mbuyi\nKasongo Family\nPastor Daniel")}
          />
          <div role="radiogroup" aria-label={t("Type d'invitation", "Invitation type")} className="flex gap-2">
            {([["single", t("Seul(e)", "Single")], ["couple", t("En couple", "Couple")]] as const).map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={partyType === v}
                onClick={() => setPartyType(v)}
                className={`min-h-10 flex-1 rounded-lg border px-3 text-sm transition-colors ${partyType === v ? "border-primary bg-primary/10 text-primary font-medium" : "text-muted-foreground"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">{t("S'applique aux noms ajoutés ci-dessus. L'invité voit « invitation personnelle » ou « invitation pour deux » ; vous pouvez changer le type ensuite.", "Applies to the names added above. The guest sees “personal invitation” or “invitation for two”; you can change the type afterwards.")}</p>
          <Button type="button" size="sm" className="w-full sm:w-auto" onClick={add} disabled={busy || !text.trim()}>
            {busy ? <Loader2 className="animate-spin" /> : <Plus />} {t("Ajouter", "Add")}
          </Button>
        </div>

        {!published && guests.length > 0 && (
          <p className="text-muted-foreground text-xs">{t("Les liens personnels fonctionneront une fois l'invitation publiée.", "Personal links will work once the invitation is published.")}</p>
        )}

        {scannerHref && guests.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
            <p>
              {guests.filter((g) => g.checkedIn).length} / {guests.length} {t("invités entrés.", "guests checked in.")}
            </p>
            <Button asChild size="sm">
              <Link href={scannerHref}>
                <ScanLine /> {t("Scanner les entrées", "Scan entries")}
              </Link>
            </Button>
          </div>
        )}

        {guests.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {guests.map((g) => {
              const st = STATUS[g.attendance ?? "none"];
              return (
                <li key={g.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="truncate text-sm font-medium">{g.name}</span>
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <button
                      type="button"
                      onClick={() => setType(g.id, g.partyType === "couple" ? "single" : "couple")}
                      className="text-muted-foreground hover:text-foreground min-h-8 rounded-full border px-2.5 text-xs"
                      aria-label={t(`Type d'invitation de ${g.name} : ${g.partyType === "couple" ? "couple" : "personnel"}. Changer`, `Invitation type for ${g.name}: ${g.partyType === "couple" ? "couple" : "personal"}. Change`)}
                    >
                      {g.partyType === "couple" ? t("Couple", "Couple") : t("Seul(e)", "Single")}
                    </button>
                    {g.checkedIn && <Badge variant="success">{t("Entré(e)", "Checked in")}</Badge>}
                  </div>
                  <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-1.5 sm:flex">
                    <CopyButton value={linkFor(g)} label={t("Lien", "Link")} className="w-full sm:w-auto" />
                    <Button asChild variant="outline" size="sm" className="w-full sm:w-auto">
                      <a href={whatsappFor(g)} target="_blank" rel="noopener noreferrer">
                        <MessageCircle /> WhatsApp
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t(`Retirer ${g.name}`, `Remove ${g.name}`)}
                      onClick={() => remove(g.id)}
                      disabled={removing === g.id}
                    >
                      {removing === g.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
