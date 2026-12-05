import type { Metadata } from "next";
import { read } from "@/lib/db";
import { formatEuro, formatTime } from "@/lib/format";
import { paymentsLive } from "@/lib/payments";
import { ticketStock } from "@/lib/raffle";
import Link from "next/link";
import { TicketForm } from "@/components/forms/TicketForm";
import { Icon } from "@/components/Icon";
import { Photo } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Tombola",
  description: "Les lots de la tombola de la Nuit de la Traversée. Choisissez vos tickets et payez en ligne, les numéros arrivent par email.",
};

export default async function TombolaPage({ searchParams }: { searchParams: Promise<{ annule?: string; complet?: string }> }) {
  const db = await read();
  const { event, prizes } = db;
  const { annule, complet } = await searchParams;
  const { left } = ticketStock(db);
  // Online sales open by themselves once a Stripe key is configured; until then, tickets go through the organizers.
  const online = paymentsLive();
  const sorted = [...prizes].sort((a, b) => a.rank - b.rank);

  return (
    <section className="relative pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,7rem)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(45% 60% at 90% 10%, rgb(201 102 63 / 0.14), transparent 70%)" }}
      />
      <div className="wrap grid gap-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20">
        <div className="grid content-start gap-10">
          <div className="grid gap-6">
            <h1 className="display enter text-display text-cream">
              La tombola <em className="italic text-champagne">de minuit</em>
            </h1>
            <p className="enter max-w-lg text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
              {formatEuro(event.ticketPriceCents)} le ticket. Tirage sur scène à {formatTime(event.drawTime)}. Voici les lots à
              gagner cette année.
            </p>
          </div>

          <div className="enter" style={{ "--i": 2 } as React.CSSProperties}>
            <h2 className="caps mb-2 text-muted">Les lots</h2>
            <ol className="border-t border-line">
              {sorted.map((p) => (
                <li key={p.id} className="grid grid-cols-[3rem_1fr] items-start gap-4 border-b border-line py-6 sm:grid-cols-[4.5rem_1fr]">
                  <span className="display num text-4xl leading-none text-champagne">{p.rank}</span>
                  <span className={`grid gap-5 ${p.image ? "sm:grid-cols-[minmax(0,1fr)_10rem]" : ""}`}>
                    <span className="grid content-start gap-1">
                      <span className="display text-2xl text-cream">{p.title}</span>
                      <span className="text-sand">{p.description}</span>
                    </span>
                    {p.image && <Photo src={p.image} alt={p.title} ratio="4/3" sizes="(min-width: 640px) 10rem, 80vw" className="sm:order-none" />}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
          {online ? (
            <div className="panel enter p-6 sm:p-10" style={{ "--i": 3 } as React.CSSProperties}>
              <h2 className="display mb-8 text-4xl text-cream">Vos tickets</h2>
              {annule && (
                <p role="status" className="mb-6 border border-line-strong p-4 text-sm text-sand">
                  Paiement annulé. Rien n&apos;a été débité, vous pouvez recommencer.
                </p>
              )}
              {complet && (
                <p role="alert" className="mb-6 border border-danger/40 p-4 text-sm text-cream">
                  Les derniers tickets sont partis pendant votre paiement. Rien n&apos;a été débité.
                </p>
              )}
              {left > 0 ? (
                <>
                  {left <= 20 && (
                    <p className="mb-6 text-terracotta-bright">
                      Plus que <span className="num">{left}</span> ticket{left > 1 ? "s" : ""}.
                    </p>
                  )}
                  <TicketForm priceCents={event.ticketPriceCents} max={Math.min(event.maxTicketsPerOrder, left)} demo={false} />
                </>
              ) : (
                <p className="text-lg text-sand">Tous les tickets sont vendus. Rendez-vous au tirage à {formatTime(event.drawTime)}.</p>
              )}
            </div>
          ) : (
            <div className="panel enter grid gap-6 p-6 sm:p-10" style={{ "--i": 3 } as React.CSSProperties}>
              <h2 className="display text-4xl text-cream">Participer</h2>
              <p className="text-lg text-sand">
                Les tickets se réservent auprès de l&apos;organisation. Écrivez-nous et nous vous indiquons comment obtenir les
                vôtres.
              </p>
              <p className="display num text-5xl text-champagne">
                {formatEuro(event.ticketPriceCents)} <span className="text-2xl text-sand">le ticket</span>
              </p>
              <Link href="/contact" className="btn btn-primary w-fit">
                Contacter l&apos;organisation <Icon name="arrow" size={16} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
