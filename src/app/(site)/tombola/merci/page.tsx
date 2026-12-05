import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { read } from "@/lib/db";
import { formatEuro, formatTime } from "@/lib/format";
import { freshOrder, ticketsPdfPath } from "@/lib/payments";
import { Icon } from "@/components/Icon";
import { Reload } from "./Reload";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = { title: "Vos tickets de tombola", robots: { index: false } };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  const { commande } = await searchParams;
  const order = await freshOrder(commande);
  if (!order) notFound();
  const { event } = await read();
  const paid = order.status === "payée" && order.ticketNumbers.length > 0 && order.token;

  if (!paid) {
    const cancelled = order.status === "annulée";
    return (
      <section className="grid min-h-[80svh] place-items-center pt-[var(--header-h)]">
        <div className="wrap grid max-w-xl justify-items-center gap-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-full border border-champagne/50 text-champagne">
            <Icon name={cancelled ? "close" : "clock"} size={24} />
          </span>
          <h1 className="display text-[clamp(2.5rem,6vw,4rem)] leading-none text-cream">
            {cancelled ? "Paiement non abouti" : "Paiement en cours de validation"}
          </h1>
          <p className="max-w-md text-sand">
            {cancelled
              ? "Rien n'a été débité. Vous pouvez reprendre des tickets."
              : "La banque confirme le paiement. Cette page se met à jour toute seule, vos tickets s'afficheront ici."}
          </p>
          {cancelled ? (
            <Link href="/tombola" className="btn btn-primary">
              Reprendre des tickets
            </Link>
          ) : (
            <Reload />
          )}
        </div>
      </section>
    );
  }

  const pdf = ticketsPdfPath(order);
  const plural = order.ticketNumbers.length > 1;
  return (
    <section className="pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,6rem)]">
      <div className="wrap grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
        <div className="grid content-start gap-6">
          <h1 className="display enter text-display text-cream">Merci, {order.name.split(" ")[0]}</h1>
          <p className="enter max-w-md text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
            {formatEuro(order.amountCents)} payés. {plural ? "Vos tickets partent" : "Votre ticket part"} aussi à{" "}
            <span className="text-cream">{order.email}</span>. Tirage à {formatTime(event.drawTime)}.
          </p>
          <ul className="enter flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties} aria-label={plural ? "Vos numéros" : "Votre numéro"}>
            {order.ticketNumbers.map((n) => (
              <li key={n} className="display num border border-champagne/40 bg-champagne/5 px-5 py-3 text-3xl text-champagne">
                {n}
              </li>
            ))}
          </ul>
          <div className="enter flex flex-wrap gap-3 pt-2" style={{ "--i": 3 } as React.CSSProperties}>
            <a href={pdf} download={`tickets-tombola-${order.id.toUpperCase()}.pdf`} className="btn btn-primary">
              Télécharger {plural ? "mes tickets" : "mon ticket"}
            </a>
            <Link href="/inscription" className="btn btn-ghost">
              S&apos;inscrire à la soirée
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
