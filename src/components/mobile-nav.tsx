"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

/** Menu du site sur téléphone : panneau pleine largeur sous l'en-tête, qui se referme dès qu'on touche un lien. */
export function MobileNav({ links, openLabel, closeLabel, children }: { links: { href: string; label: string }[]; openLabel: string; closeLabel: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-accent flex size-11 items-center justify-center rounded-xl border"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>
      {open && (
        <div id="mobile-menu" className="bg-background absolute inset-x-0 top-full border-b shadow-lg">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-2">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="hover:bg-accent rounded-xl px-3 py-3.5 text-base font-medium">
                {l.label}
              </Link>
            ))}
          </nav>
          {children && <div className="mx-auto flex max-w-7xl flex-col gap-4 border-t px-4 py-4">{children}</div>}
        </div>
      )}
    </div>
  );
}
