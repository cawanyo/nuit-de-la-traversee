import { Suspense } from "react";

export default function OrganisateurLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>{children}</Suspense>;
}
