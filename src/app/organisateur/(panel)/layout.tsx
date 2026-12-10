import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { Icon } from "@/components/Icon";
import { Wordmark } from "@/components/Wordmark";
import { logout } from "../actions";
import { AdminNav, Flash } from "./AdminNav";

export const metadata: Metadata = { title: "Espace organisateur", robots: { index: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* On phones only the section links stay pinned; the logo row scrolls away to free the screen. */}
      <aside className="max-lg:contents lg:sticky lg:top-0 lg:z-30 lg:h-dvh lg:border-r lg:border-line lg:bg-ink/95 lg:backdrop-blur-xl">
        <div className="max-lg:contents lg:flex lg:h-full lg:flex-col lg:gap-6 lg:px-4 lg:py-6">
          <div className="flex items-center justify-between gap-4 max-lg:px-5 max-lg:py-3">
            <Link href="/organisateur" className="flex min-h-11 items-center">
              <Wordmark />
            </Link>
            <Link href="/" aria-label="Voir le site" className="grid size-11 shrink-0 place-items-center text-sand transition-colors hover:text-cream lg:hidden">
              <Icon name="external" size={20} />
            </Link>
          </div>
          <AdminNav />
          <div className="mt-auto hidden gap-1 border-t border-line pt-4 lg:grid">
            <Link href="/" className="flex min-h-11 items-center gap-3 px-3 text-sand transition-colors hover:text-cream">
              <Icon name="external" size={18} className="text-muted" /> Voir le site
            </Link>
            <form action={logout}>
              <button className="flex min-h-11 w-full items-center gap-3 px-3 text-sand transition-colors hover:text-cream">
                <Icon name="logout" size={18} className="text-muted" /> Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main id="contenu" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        {children}
        <form action={logout} className="mt-16 lg:hidden">
          <button className="btn btn-ghost w-full">Se déconnecter</button>
        </form>
      </main>
      <Suspense>
        <Flash />
      </Suspense>
    </div>
  );
}
