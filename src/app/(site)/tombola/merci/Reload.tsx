"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-asks the server every few seconds while the bank confirms the payment. */
export function Reload() {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(id);
  }, [router]);
  return (
    <span className="flex items-center gap-3 text-sm text-muted" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-champagne motion-reduce:animate-none" aria-hidden />
      Vérification du paiement…
    </span>
  );
}
