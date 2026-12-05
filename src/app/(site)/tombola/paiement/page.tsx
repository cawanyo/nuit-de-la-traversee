import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { read } from "@/lib/db";
import { formatEuro } from "@/lib/format";
import { paymentsLive } from "@/lib/payments";
import { confirmDemoPayment } from "@/app/actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = { title: "Paiement (démonstration)", robots: { index: false } };

// Stands in for the payment provider while no Stripe key is configured.
export default async function DemoPaymentPage({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  if (paymentsLive()) redirect("/tombola");
  const { commande } = await searchParams;
  const { raffleOrders } = await read();
  const order = raffleOrders.find((o) => o.id === commande);
  if (!order) notFound();
  if (order.status === "payée") redirect(`/tombola/merci?commande=${order.id}`);

  return (
    <section className="grid min-h-[80svh] place-items-center pt-[var(--header-h)]">
      <div className="wrap max-w-xl py-16">
        <div className="panel grid gap-6 p-8 sm:p-10">
          <p className="caps w-fit border border-terracotta/50 px-3 py-1.5 text-terracotta-bright">Mode démonstration</p>
          <h1 className="display text-5xl text-cream">Paiement simulé</h1>
          <p className="text-sand">
            Aucun prestataire de paiement n&apos;est encore branché. Ce bouton remplace le paiement réel pour tester le parcours
            de bout en bout.
          </p>
          <dl className="grid grid-cols-2 gap-y-3 border-y border-line py-5 text-sand">
            <dt>Commande</dt>
            <dd className="num text-right text-cream">{order.id.toUpperCase()}</dd>
            <dt>Tickets</dt>
            <dd className="num text-right text-cream">{order.quantity}</dd>
            <dt>Total</dt>
            <dd className="display num text-right text-3xl text-cream">{formatEuro(order.amountCents)}</dd>
          </dl>
          <form action={confirmDemoPayment} className="flex flex-wrap gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <button type="submit" className="btn btn-primary">
              Simuler le paiement
            </button>
            <Link href="/tombola?annule=1" className="btn btn-ghost">
              Annuler
            </Link>
          </form>
        </div>
      </div>
    </section>
  );
}
