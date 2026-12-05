import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { Wordmark } from "@/components/Wordmark";
import { LoginForm } from "./LoginForm";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = { title: "Espace organisateur", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/organisateur");
  return (
    <main id="contenu" className="grid min-h-dvh place-items-center px-5">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{ background: "radial-gradient(40% 50% at 50% 0%, rgb(201 102 63 / 0.14), transparent 70%)" }}
      />
      <div className="grid w-full max-w-sm gap-10">
        <Wordmark />
        <div className="grid gap-3">
          <h1 className="display text-5xl text-cream">Espace organisateur</h1>
          <p className="text-sand">Réservé à l&apos;équipe d&apos;organisation.</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
