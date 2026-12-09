import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/ui";
import { FindOrderForm } from "@/components/forms/FindOrderForm";

export const metadata: Metadata = {
  title: "Modifier ma pré-commande",
  description: "Retrouvez votre pré-commande au Village des Saveurs avec son numéro pour la modifier ou la supprimer.",
};

export default function FindOrderPage() {
  return (
    <>
      <PageIntro
        title={
          <>
            Modifier <em className="italic text-champagne">ma commande</em>
          </>
        }
        lede="Entrez le numéro de votre pré-commande pour changer vos plats, votre formule ou vos coordonnées, ou pour la supprimer."
      />
      <section className="border-t border-line py-[clamp(4rem,10vh,6rem)]">
        <div className="wrap grid gap-6">
          <FindOrderForm />
          <p className="text-sm text-muted">
            Pas encore de commande ?{" "}
            <Link href="/village" className="link">
              Voir le menu
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
