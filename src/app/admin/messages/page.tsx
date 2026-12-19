import { fmtDateTime, PAGE_SIZE, pageOf } from "@/lib/admin";
import { q } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { PageTitle, Pager } from "../ui";
import { setMessageStatus } from "./actions";

type SP = { statut?: string; page?: string };
type Row = { id: string; kind: string; name: string; contact: string; organization: string | null; message: string; lang: string; status: string; created_at: string };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const t = await getT();
  const sp = await searchParams;
  const status = sp.statut === "done" ? "done" : "new";
  const page = pageOf(sp.page);
  const kindLabel: Record<string, string> = {
    question: t("Question", "Question"),
    hotel: t("Hôtel", "Hotel"),
    transport: t("Transport", "Transport"),
    organizer: t("Organisateur", "Organizer"),
    other: t("Autre", "Other"),
  };

  const [rows, count] = await Promise.all([
    q<Row>`SELECT id, kind, name, contact, organization, message, lang, status, created_at FROM contact_messages
           WHERE status = ${status} ORDER BY id DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    q<{ n: number }>`SELECT count(*)::int AS n FROM contact_messages WHERE status = ${status}`,
  ]);

  return (
    <>
      <PageTitle title={t("Messages", "Messages")} hint={t("Questions et candidatures de partenaires envoyées depuis le formulaire de contact du site.", "Questions and partner applications sent from the website contact form.")} />
      <div className="mb-4 flex gap-1.5">
        {[["new", t("À traiter", "To handle")], ["done", t("Traités", "Handled")]].map(([k, label]) => (
          <a key={k} href={k === "new" ? "/admin/messages" : "/admin/messages?statut=done"} aria-current={k === status ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${k === status ? "bg-primary text-primary-foreground border-primary" : "hover:bg-accent"}`}>
            {label}
          </a>
        ))}
      </div>
      <div className="bg-card divide-y rounded-xl border text-sm">
        {rows.length === 0 && <p className="text-muted-foreground p-8 text-center">{t("Aucun message ici.", "No messages here.")}</p>}
        {rows.map((m) => (
          <div key={m.id} className="space-y-2 px-4 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{m.name} <span className="text-muted-foreground font-normal">· {m.contact}</span></span>
              <span className="text-muted-foreground text-xs">{fmtDateTime(m.created_at)} · {m.lang.toUpperCase()}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-accent rounded-full px-2.5 py-0.5 text-xs font-medium">{kindLabel[m.kind] ?? m.kind}</span>
              {m.organization && <span className="text-muted-foreground text-xs">{m.organization}</span>}
            </div>
            <p className="whitespace-pre-wrap break-words">{m.message}</p>
            <form action={setMessageStatus}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="status" value={m.status === "new" ? "done" : "new"} />
              <button type="submit" className="hover:bg-accent min-h-9 rounded-lg border px-3 text-xs font-medium">
                {m.status === "new" ? t("Marquer comme traité", "Mark as handled") : t("Remettre à traiter", "Mark as to handle")}
              </button>
            </form>
          </div>
        ))}
      </div>
      <Pager base="/admin/messages" params={{ statut: status === "done" ? "done" : undefined }} page={page} total={count[0]?.n ?? 0} />
    </>
  );
}
