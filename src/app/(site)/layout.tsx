import { Suspense } from "react";
import { SiteFooter } from "@/components/SiteFooter";

// Pages read live data on each request (organizer edits show at once).
// The static shell (header, ground) is sent first; page content streams in.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main id="contenu">
        <Suspense fallback={<div className="min-h-[100svh]" aria-busy="true" />}>{children}</Suspense>
      </main>
      <Suspense>
        <SiteFooter />
      </Suspense>
    </>
  );
}
