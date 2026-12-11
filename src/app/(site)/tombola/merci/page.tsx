import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatEuro } from "@/lib/format";
import { orderForReturn, ticketsLink } from "@/lib/payments";
import { lapsed } from "@/lib/raffle";
import { Icon } from "@/components/Icon";
import { Reload } from "./Reload";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = { title: "Vos tickets de tombola", robots: { index: false } };

// Stripe sends the buyer back here after paying. The token is the order's secret.
export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(t)) notFound();
  const order = await orderForReturn(t);
  if (!order) notFound();

  if (order.status !== "payée") {
    const failed = order.status === "annulée" || lapsed(order);
    return (
      <section className="grid min-h-[80svh] place-items-center pt-[var(--header-h)]">
        <div className="wrap grid max-w-xl justify-items-center gap-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-full border border-champagne/50 text-champagne">
            <Icon name={failed ? "close" : "clock"} size={24} />
          </span>
          <h1 className="display text-[clamp(2.5rem,6vw,4rem)] leading-none text-cream">
            {failed ? "Paiement non abouti" : "Paiement en cours de validation"}
          </h1>
          <p className="max-w-md text-sand">
            {failed
              ? "Rien n'a été débité et les numéros ont été libérés. Vous pouvez reprendre des tickets."
              : "Votre banque confirme le paiement. Cette page se met à jour toute seule : vos numéros s'afficheront ici."}
          </p>
          {failed ? (
            <Link href="/tombola#tickets" className="btn btn-primary">
              Reprendre des tickets
            </Link>
          ) : (
            <Reload />
          )}
        </div>
      </section>
    );
  }

  const pdf = ticketsLink(order);
  const plural = order.numbers.length > 1;
  const ref = order.id.toUpperCase();
  return (
    <section className="pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,6rem)]">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div className="grid content-start gap-6">
          <h1 className="display enter text-display text-cream">Merci, {order.name.split(" ")[0]}</h1>
          <p className="enter max-w-md text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
            {formatEuro(order.amountCents)} payés. {plural ? "Vos numéros" : "Votre numéro"} de tombola, à garder jusqu&apos;au tirage :
          </p>
          <ul className="enter flex flex-wrap gap-2" style={{ "--i": 2 } as React.CSSProperties} aria-label={plural ? "Vos numéros" : "Votre numéro"}>
            {order.numbers.map((n) => (
              <li key={n} className="display num grid min-w-16 place-items-center border border-champagne/50 px-3 py-2 text-3xl text-champagne">
                {n}
              </li>
            ))}
          </ul>
          <p className="enter text-sand" style={{ "--i": 3 } as React.CSSProperties}>
            Réservation n° <span className="num text-champagne">{ref}</span>. Le PDF de vos tickets part aussi à{" "}
            <span className="text-cream">{order.email}</span>.
          </p>
          <div className="enter flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            <a href={pdf} download={`tombola-${ref}.pdf`} className="btn btn-primary">
              Télécharger {plural ? "mes tickets" : "mon ticket"}
            </a>
            <Link href="/tombola" className="btn btn-ghost">
              Revoir les lots
            </Link>
          </div>
        </div>
        <object
          data={pdf}
          type="application/pdf"
          aria-label={plural ? "PDF de vos tickets" : "PDF de votre ticket"}
          className="enter aspect-[1/1.414] w-full max-w-md justify-self-center rounded-[2px] border border-line bg-ink-2 lg:justify-self-end"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <a href={pdf} target="_blank" rel="noopener" className="btn btn-primary m-6">
            Ouvrir {plural ? "mes tickets" : "mon ticket"} en PDF
          </a>
        </object>
      </div>
    </section>
  );
}
