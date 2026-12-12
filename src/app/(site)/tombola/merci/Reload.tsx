"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const EVERY_MS = 2000;
const GIVE_UP_MS = 90_000;

/** Re-asks the server while the bank confirms the payment, then hands over to the email. */
export function Reload() {
  const router = useRouter();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => {
      if (Date.now() - started > GIVE_UP_MS) {
        window.clearInterval(id);
        setLate(true);
      } else router.refresh();
    }, EVERY_MS);
    return () => window.clearInterval(id);
  }, [router]);
  if (late)
    return (
      <p className="max-w-md text-sm text-muted" role="status">
        La confirmation prend plus de temps que prévu. Vos tickets vous seront envoyés par email dès qu&apos;elle arrive.
      </p>
    );
  return (
    <span className="flex items-center gap-3 text-sm text-muted" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-champagne motion-reduce:animate-none" aria-hidden />
      Vérification du paiement…
    </span>
  );
}
