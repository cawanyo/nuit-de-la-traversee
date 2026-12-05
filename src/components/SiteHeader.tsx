"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { NAV } from "@/lib/nav";
import { Wordmark } from "./Wordmark";

export function SiteHeader() {
  const pathname = usePathname();
  // The menu belongs to the page it was opened on: navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setOpenOn((typeof v === "function" ? v(open) : v) ? pathname : null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const first = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname.startsWith("/organisateur")) return null;

  return (
    <>
      <a
        href="#contenu"
        className="caps fixed left-4 top-3 z-[60] -translate-y-24 bg-champagne px-4 py-3 text-ink focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ease-[var(--ease-out-expo)] ${
          scrolled || open ? "border-b border-line bg-ink/80 backdrop-blur-xl" : "border-b border-transparent"
        }`}
      >
        <div className="wrap flex h-[var(--header-h)] items-center justify-between gap-6">
          <Link href="/" className="relative z-10 flex min-h-11 items-center" aria-label="Nuit de la Traversée, accueil">
            <Wordmark />
          </Link>

          <nav aria-label="Navigation principale" className="hidden lg:block">
            <ul className="flex items-center gap-8">
              {NAV.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`caps group relative inline-flex min-h-11 items-center text-[0.66rem] transition-colors duration-300 ${
                        active ? "text-champagne" : "text-sand hover:text-cream"
                      }`}
                    >
                      {item.label}
                      <span
                        className={`absolute inset-x-0 bottom-2.5 h-px origin-left bg-terracotta transition-transform duration-500 ease-[var(--ease-out-expo)] ${
                          active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                        }`}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/inscription" className="btn btn-primary hidden !min-h-10 !px-5 sm:inline-flex">
              S&apos;inscrire
            </Link>
            <button
              type="button"
              className="relative z-10 grid size-11 place-items-center text-cream lg:hidden"
              aria-expanded={open}
              aria-controls="menu-mobile"
              aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setOpen((v) => !v)}
            >
              <Icon name={open ? "close" : "menu"} size={24} />
            </button>
          </div>
        </div>
      </header>

      <div
        id="menu-mobile"
        className={`fixed inset-0 z-40 bg-ink transition-[opacity,visibility] duration-500 ease-[var(--ease-out-expo)] lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
        aria-hidden={!open}
      >
        <nav aria-label="Navigation mobile" className="wrap flex h-full flex-col justify-between pb-10 pt-28">
          <ul className="grid gap-1">
            {[{ href: "/", label: "Accueil" }, ...NAV].map((item, i) => (
              <li
                key={item.href}
                style={{ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" }}
                className={`transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)] ${
                  open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                }`}
              >
                <Link
                  href={item.href}
                  tabIndex={open ? 0 : -1}
                  className="display flex min-h-14 items-center border-b border-line text-[2.1rem] text-cream"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/inscription" tabIndex={open ? 0 : -1} className="btn btn-primary w-full">
            S&apos;inscrire à la soirée
          </Link>
        </nav>
      </div>
    </>
  );
}
