import type { Metadata } from "next";
import Link from "next/link";
import { readContent } from "@/lib/db";
import { formatEuro } from "@/lib/format";
import { CATERER_PHOTO, formulaOrderable } from "@/lib/menu";
import { PageIntro, Photo } from "@/components/ui";
import { PreorderForm } from "@/components/forms/PreorderForm";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Village des Saveurs",
  description: "Le menu du traiteur de la soirée : entrées, plats, desserts, boissons et formules. Pré-commandez en ligne et réglez sur place.",
};

export default async function VillagePage() {
  const { caterer, menu, formulas } = await readContent();
  const dishes = menu.filter((d) => d.available);
  const sets = formulas.filter((f) => formulaOrderable(f, menu));
  const from = sets.length ? Math.min(...sets.map((f) => f.priceCents)) : null;
  return (
    <>
      <PageIntro
        title={
          <>
            Le Village <em className="italic text-champagne">des Saveurs</em>
          </>
        }
        lede={`${caterer.name}. ${caterer.description}`}
        aside={<Photo src={caterer.image || CATERER_PHOTO} alt={caterer.name} ratio="4/3" priority sizes="(min-width: 1024px) 40vw, 100vw" />}
      >
        {caterer.preorderOpen && (
          <a href="#commande" className="btn btn-primary">
            Pré-commander{from !== null ? ` · formules dès ${formatEuro(from)}` : ""}
          </a>
        )}
        <Link href="/village/commande" className="btn btn-ghost">
          Modifier ma commande
        </Link>
      </PageIntro>
      <div className="border-t border-line">
        <PreorderForm menu={dishes} formulas={sets} open={caterer.preorderOpen} aLaCarte={caterer.aLaCarte} pickupNote={caterer.pickupNote} />
      </div>
    </>
  );
}
