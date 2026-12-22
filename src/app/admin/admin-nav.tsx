"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, BedDouble, Ship, Mail, ClipboardList, Undo2, CalendarDays, ImageIcon, LayoutDashboard, Receipt, ScrollText, Settings2, ShieldAlert, SlidersHorizontal, Ticket, Users } from "lucide-react";

import { useT } from "@/components/lang-provider";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Vue d'ensemble", en: "Overview", icon: LayoutDashboard },
  { href: "/admin/commandes", label: "Commandes", en: "Orders", icon: Receipt },
  { href: "/admin/utilisateurs", label: "Utilisateurs", en: "Users", icon: Users },
  { href: "/admin/evenements", label: "Événements", en: "Events", icon: CalendarDays },
  { href: "/admin/hotels", label: "Hôtels", en: "Hotels", icon: BedDouble },
  { href: "/admin/reservations-hotel", label: "Réservations d'hôtel", en: "Hotel bookings", icon: ClipboardList },
  { href: "/admin/transport", label: "Transport", en: "Transport", icon: Ship },
  { href: "/admin/versements", label: "Versements", en: "Payouts", icon: Banknote },
  { href: "/admin/remboursements", label: "Remboursements", en: "Refunds", icon: Undo2 },
  { href: "/admin/invitations", label: "Invitations", en: "Invitations", icon: Ticket },
  { href: "/admin/reglages", label: "Réglages", en: "Settings", icon: SlidersHorizontal },
  { href: "/admin/photos", label: "Photos d'exemple", en: "Sample photos", icon: ImageIcon },
  { href: "/admin/messages", label: "Messages", en: "Messages", icon: Mail },
  { href: "/admin/moderation", label: "Modération", en: "Moderation", icon: ShieldAlert },
  { href: "/admin/journal", label: "Journal", en: "Log", icon: ScrollText },
  { href: "/admin/systeme", label: "Système", en: "System", icon: Settings2 },
] as const;

export function AdminNav({ openReports, toRefund }: { openReports: number; toRefund: number }) {
  const t = useT();
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return (
    <nav aria-label={t("Administration", "Administration")} className="no-scrollbar bg-background/90 sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-4 flex gap-1 overflow-x-auto border-b px-4 py-2 backdrop-blur lg:static lg:mx-0 lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0">
      {ITEMS.map(({ href, label, en, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? "page" : undefined}
          className={cn(
            "flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap transition-colors",
            active(href) ? "bg-primary/12 text-primary font-medium" : "text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          <Icon className="size-4" />
          {t(label, en)}
          {href === "/admin/commandes" && toRefund > 0 && (
            <span className="bg-destructive text-destructive-foreground ml-auto rounded-full px-1.5 text-[10px] leading-4 font-semibold">{toRefund}</span>
          )}
          {href === "/admin/moderation" && openReports > 0 && (
            <span className="bg-destructive text-destructive-foreground ml-auto rounded-full px-1.5 text-[10px] leading-4 font-semibold">{openReports}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
