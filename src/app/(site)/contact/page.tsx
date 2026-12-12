import type { Metadata } from "next";
import { readContent } from "@/lib/db";
import { Icon } from "@/components/Icon";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Contact et questions fréquentes",
  description: "Les réponses aux questions les plus fréquentes sur la Nuit de la Traversée, et l'adresse pour écrire à l'équipe.",
};

export default async function ContactPage() {
  const { faq, event } = await readContent();
  return (
    <>
      <section className="relative pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,6rem)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: "radial-gradient(45% 60% at 85% 5%, rgb(201 102 63 / 0.13), transparent 70%)" }}
        />
        <div className="wrap grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-20">
          <div className="grid content-start gap-6 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
            <h1 className="display enter text-display text-cream">
              Vos <em className="italic text-champagne">questions</em>
            </h1>
            <p className="enter max-w-sm text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
              Les réponses aux questions qui reviennent le plus. Pour le reste, écrivez-nous.
            </p>
            {/* <a href={`mailto:${event.contactEmail}`} className="link enter flex w-fit items-center gap-3" style={{ "--i": 2 } as React.CSSProperties}>
              <Icon name="mail" size={18} /> {event.contactEmail}
            </a> */}
            <p className="link enter flex w-fit items-center gap-3" style={{ "--i": 2 } as React.CSSProperties}>
              {event.contactPhone}
            </p>
          </div>
          <div className="enter border-t border-line" style={{ "--i": 3 } as React.CSSProperties}>
            {faq.map((f) => (
              <details key={f.id} className="group border-b border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg text-cream transition-colors hover:text-champagne [&::-webkit-details-marker]:hidden">
                  {f.question}
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line transition-transform duration-500 ease-[var(--ease-out-expo)] group-open:rotate-45 group-open:border-champagne group-open:text-champagne">
                    <Icon name="plus" size={16} />
                  </span>
                </summary>
                <p className="max-w-2xl pb-6 text-sand">{f.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

    </>
  );
}
