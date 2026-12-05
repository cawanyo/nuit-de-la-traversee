import type { Metadata } from "next";
import { read } from "@/lib/db";
import { vendorImage } from "@/lib/vendors";
import type { VendorCategory } from "@/lib/types";
import { Icon } from "@/components/Icon";
import { PageIntro, Photo } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Village des Saveurs",
  description: "Traiteur, cafétéria, bar à cocktails et douceurs : les prestataires du Village des Saveurs, ouverts toute la nuit.",
};

const CATEGORY: Record<VendorCategory, { label: string; icon: string }> = {
  traiteur: { label: "Traiteur", icon: "plate" },
  cafeteria: { label: "Cafétéria", icon: "cup" },
  cocktails: { label: "Bar à cocktails", icon: "glass" },
  autre: { label: "Douceurs", icon: "sparkle" },
};

export default async function VillagePage() {
  const { vendors, event } = await read();
  return (
    <>
      <PageIntro
        title={
          <>
            Le Village <em className="italic text-champagne">des Saveurs</em>
          </>
        }
        lede={`De quoi dîner, se réchauffer et trinquer, des portes à ${event.doorsOpen.replace(":", " h ")} jusqu'à la fermeture. Carte bancaire et espèces acceptées.`}
      >
        <nav aria-label="Prestataires" className="flex flex-wrap gap-2">
          {vendors.map((v) => (
            <a key={v.id} href={`#${v.id}`} className="btn btn-ghost !min-h-11">
              <Icon name={CATEGORY[v.category].icon} size={16} /> {CATEGORY[v.category].label}
            </a>
          ))}
        </nav>
      </PageIntro>

      {vendors.map((v, i) => (
        <section key={v.id} id={v.id} aria-labelledby={`${v.id}-t`} className={`border-t border-line py-[clamp(4rem,10vh,6.5rem)] ${i % 2 ? "bg-ink-1" : ""}`}>
          <div className={`wrap grid items-center gap-10 lg:grid-cols-2 lg:gap-20`}>
            <div className={i % 2 ? "lg:order-2" : ""}>
              <Photo src={vendorImage(v)} alt={v.name} ratio="4/3" priority={i === 0} sizes="(min-width: 1024px) 45vw, 100vw" />
            </div>
            <div className="grid gap-6">
              <p className="caps flex items-center gap-3 text-champagne">
                <Icon name={CATEGORY[v.category].icon} size={18} />
                {CATEGORY[v.category].label}
              </p>
              <h2 id={`${v.id}-t`} className="display text-title text-cream">
                {v.name}
              </h2>
              <p className="max-w-md text-lg text-sand">{v.description}</p>
              <ul className="border-t border-line">
                {v.offer.map((o) => (
                  <li key={o} className="flex items-center gap-3 border-b border-line py-3.5 text-cream">
                    <span className="size-1.5 rounded-full bg-terracotta" aria-hidden />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
