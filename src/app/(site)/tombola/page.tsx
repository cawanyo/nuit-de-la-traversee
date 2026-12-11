import type { Metadata } from "next";
import Link from "next/link";
import { readContent } from "@/lib/db";
import { formatEuro, formatTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { TicketForm } from "@/components/forms/TicketForm";
import { Shelf } from "@/components/tombola/Shelf";
import { stripeConfigured } from "@/lib/payments";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Tombola",
  description: "Les lots de la tombola de la Nuit de la Traversée. Prenez vos tickets en ligne.",
};

export default async function TombolaPage() {
  const { raffle, lots, ticketsLeft } = await readContent();
  const price = formatEuro(raffle.priceCents);
  const draw = raffle.drawTime ? `tirage à ${formatTime(raffle.drawTime)}` : "";
  const open = raffle.open && ticketsLeft > 0;
  const max = Math.min(raffle.maxPerOrder, ticketsLeft);
  const online = stripeConfigured() && raffle.payOnline;

  return (
    <>
      <header className="relative overflow-hidden pt-[calc(var(--header-h)+clamp(1.5rem,5vh,3.5rem))] pb-[clamp(0.5rem,2vh,1.5rem)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: "radial-gradient(45% 70% at 50% 0%, rgb(201 102 63 / 0.14), transparent 70%)" }}
        />
        <div className="wrap grid justify-items-center gap-5 text-center">
          <h1 className="display enter text-[clamp(2.75rem,6vw,4.75rem)] leading-[0.98] text-cream">
            La tombola <em className="italic text-champagne">de la Traversée</em>
          </h1>
          <p className="enter max-w-xl text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
            {lots.length} lots à gagner. {price} le ticket, numéros {raffle.firstTicket} à {raffle.lastTicket}
            {draw ? `, ${draw}` : ""}.
          </p>
          {open && (
            <a href="#tickets" className="btn btn-primary enter" style={{ "--i": 2 } as React.CSSProperties}>
              Prendre des tickets <Icon name="arrow" size={16} />
            </a>
          )}
        </div>
      </header>

      <Shelf lots={lots} priceLabel={price} drawLabel={draw ? draw.replace(/^t/, "T") : ""} ticketsOpen={open} />

      <section id="tickets" tabIndex={-1} aria-labelledby="t-tickets" className="scroll-mt-24 border-t border-line py-[clamp(4rem,10vh,6rem)] outline-none">
        <div className="wrap grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-8">
            <h2 id="t-tickets" className="display text-title text-cream">
              Vos tickets, <em className="italic text-champagne">en deux minutes</em>
            </h2>
            <ol className="grid border-t border-line">
              {[
                "Choisissez le nombre de tickets et indiquez votre nom et votre email.",
                ...(online
                  ? [
                      "Payez par carte sur la page sécurisée de Stripe. Vos numéros vous sont gardés pendant le paiement.",
                      "Vos numéros s'affichent dès le paiement validé, et le PDF de vos tickets part par email.",
                    ]
                  : ["Vos numéros s'affichent aussitôt, et le PDF de vos tickets part par email.", raffle.paymentNote]),
                draw ? `Le ${draw}, sur scène. Gardez vos numéros sous la main.` : "Le tirage a lieu sur scène pendant la soirée. Gardez vos numéros sous la main.",
              ].map((t, n) => (
                <li key={n} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-3 border-b border-line py-4 text-sand">
                  <span className="display num text-2xl text-champagne">{n + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            {open && ticketsLeft <= 20 && (
              <p className="text-terracotta-bright">
                Plus que <span className="num">{ticketsLeft}</span> ticket{ticketsLeft > 1 ? "s" : ""}.
              </p>
            )}
          </div>
          <div className="panel p-6 sm:p-10">
            {open ? (
              <TicketForm priceCents={raffle.priceCents} max={max} paymentNote={raffle.paymentNote} online={online} />
            ) : (
              <div className="grid gap-6">
                <h3 className="display text-4xl text-cream">{ticketsLeft === 0 ? "Tous les tickets sont partis" : "Réservation fermée"}</h3>
                <p className="text-lg text-sand">
                  {ticketsLeft === 0
                    ? "Merci à tous. Rendez-vous au tirage pendant la soirée."
                    : "La réservation en ligne n'est pas ouverte. Pour obtenir des tickets, écrivez-nous."}
                </p>
                {ticketsLeft > 0 && (
                  <Link href="/contact" className="btn btn-primary w-fit">
                    Contacter l&apos;organisation <Icon name="arrow" size={16} />
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
