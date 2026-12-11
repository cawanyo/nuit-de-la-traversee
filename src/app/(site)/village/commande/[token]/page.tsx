import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { read } from "@/lib/db";
import { formulaOrderable } from "@/lib/menu";
import { PageIntro } from "@/components/ui";
import { PreorderForm } from "@/components/forms/PreorderForm";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Modifier ma pré-commande",
  robots: { index: false, follow: false },
};

export default async function EditOrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) notFound();
  const { caterer, menu, formulas, preorders } = await read();
  const order = preorders.find((o) => o.token === token);
  if (!order) notFound();

  const ref = order.id.toUpperCase();
  if (order.status !== "confirmée") {
    return (
      <PageIntro
        title={<>Commande n° {ref}</>}
        lede={order.status === "servie" ? "Cette commande a déjà été servie : elle ne peut plus être modifiée." : "Cette commande a été supprimée."}
      >
        <Link href="/village" className="btn btn-primary">
          Voir le menu
        </Link>
      </PageIntro>
    );
  }

  return (
    <>
      <PageIntro
        title={
          <>
            Modifier <em className="italic text-champagne">ma commande</em>
          </>
        }
        lede={
          caterer.preorderOpen
            ? `Commande n° ${ref} au nom de ${order.name}. Changez vos plats ou vos coordonnées, puis enregistrez : un nouveau reçu vous est envoyé.`
            : `Commande n° ${ref}. Les pré-commandes sont fermées : vous pouvez encore la supprimer, mais plus la modifier.`
        }
      >
        <a href={`/village/recu/${order.token}`} target="_blank" rel="noopener" className="btn btn-ghost">
          Voir mon reçu actuel
        </a>
      </PageIntro>
      <div className="border-t border-line">
        <PreorderForm
          menu={menu.filter((d) => d.available)}
          formulas={formulas.filter((f) => formulaOrderable(f, menu))}
          open={caterer.preorderOpen}
          aLaCarte={caterer.aLaCarte}
          pickupNote={caterer.pickupNote}
          order={order}
        />
      </div>
    </>
  );
}
