import type { Metadata } from "next";
import { read } from "@/lib/db";
import { formatLongDate, formatTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { RegistrationForm } from "@/components/forms/RegistrationForm";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Inscription",
  description: "Inscrivez-vous à la Nuit de la Traversée en deux minutes, sans créer de compte. Confirmation par email.",
};

export default async function InscriptionPage() {
  const { event, registrations } = await read();
  const taken = registrations.filter((r) => r.status === "confirmée").reduce((n, r) => n + r.guests, 0);
  const left = Math.max(0, event.capacity - taken);

  return (
    <section className="relative pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,7rem)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(40% 55% at 10% 15%, rgb(201 102 63 / 0.13), transparent 70%)" }}
      />
      <div className="wrap grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-24">
        <div className="grid content-start gap-8">
          <h1 className="display enter text-display text-cream">
            Votre place pour <em className="italic text-champagne">la Traversée</em>
          </h1>
          <p className="enter max-w-md text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
            Deux minutes, aucun compte à créer. Votre PDF d&apos;inscription s&apos;affiche aussitôt, avec son QR code à présenter à l&apos;entrée.
          </p>
          <ul className="enter grid border-t border-line" style={{ "--i": 2 } as React.CSSProperties}>
            {[
              { icon: "calendar", text: formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase()) },
              { icon: "clock", text: `Portes ${formatTime(event.doorsOpen)} · fin vers ${formatTime(event.end)}` },
              { icon: "pin", text: `${event.venueName}, ${event.city}` },
              { icon: "users", text: left > 50 ? `${event.capacity} places dans la salle` : `Plus que ${left} places` },
            ].map((r) => (
              <li key={r.icon} className="flex items-center gap-4 border-b border-line py-4 text-cream">
                <Icon name={r.icon} size={18} className="shrink-0 text-champagne" />
                <span className="num">{r.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="enter" style={{ "--i": 3 } as React.CSSProperties}>
          <RegistrationForm />
        </div>
      </div>
    </section>
  );
}
