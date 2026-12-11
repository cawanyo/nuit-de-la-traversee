"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

const LINKS = [
  { href: "/organisateur", label: "Tableau de bord", icon: "chart" },
  { href: "/organisateur/inscriptions", label: "Inscriptions", icon: "users" },
  { href: "/organisateur/precommandes", label: "Pré-commandes", icon: "ticket" },
  { href: "/organisateur/traiteur", label: "Traiteur et menu", icon: "plate" },
  { href: "/organisateur/tombola", label: "Tombola", icon: "gift" },
  { href: "/organisateur/programme", label: "Programme", icon: "list" },
  { href: "/organisateur/evenement", label: "Événement et FAQ", icon: "settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  // On phones the links scroll sideways: keep the current section in view.
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);
  return (
    <nav
      ref={ref}
      aria-label="Espace organisateur"
      className="flex gap-1 overflow-x-auto [scrollbar-width:none] max-lg:sticky max-lg:top-0 max-lg:z-30 max-lg:border-y max-lg:border-line max-lg:bg-ink/95 max-lg:px-3 max-lg:py-1.5 max-lg:backdrop-blur-xl lg:grid lg:overflow-visible"
    >
      {LINKS.map((l) => {
        const active = l.href === "/organisateur" ? pathname === l.href : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-3 rounded-[3px] px-3 text-[0.95rem] transition-colors ${
              active ? "bg-ink-3 text-cream" : "text-sand hover:bg-ink-2 hover:text-cream"
            }`}
          >
            <Icon name={l.icon} size={18} className={active ? "text-terracotta-bright" : "text-muted"} />
            <span className="whitespace-nowrap">{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Confirmation line after a save; fades out on its own. */
export function Flash() {
  const params = useSearchParams();
  const error = params.get("err");
  const msg = error ?? params.get("ok");
  const key = params.toString();
  const [dismissed, setDismissed] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => setDismissed(key), 4000);
    return () => window.clearTimeout(id);
  }, [msg, key]);
  const shown = msg && dismissed !== key ? msg : null;
  if (!shown) return null;
  return (
    <p role={error ? "alert" : "status"} className="fixed inset-x-4 bottom-4 z-50 flex items-center sm:inset-x-auto sm:bottom-6 sm:right-6 gap-3 rounded-[3px] border border-line-strong bg-ink-2 px-4 py-3 text-cream shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9)]">
      <Icon name={error ? "close" : "check"} size={18} className={error ? "text-danger" : "text-ok"} /> {shown}
    </p>
  );
}
