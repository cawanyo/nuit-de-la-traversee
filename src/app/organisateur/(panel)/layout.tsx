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
      <aside className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur-xl lg:h-dvh lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col gap-6 px-4 py-4 lg:py-6">
          <div className="flex items-center justify-between gap-4">
            <Link href="/organisateur" className="flex min-h-11 items-center">
              <Wordmark />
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
