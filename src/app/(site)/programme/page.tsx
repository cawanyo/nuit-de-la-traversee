import type { Metadata } from "next";
import Link from "next/link";
import { read } from "@/lib/db";
import { formatLongDate, formatTime } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { PageIntro, Photo } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Le programme",
  description: "Le déroulement de la Nuit de la Traversée heure par heure : louange, chorales, veillée, compte à rebours et tirage de la tombola.",
};

export default async function ProgrammePage() {
  const { event, programme } = await read();
  const before = programme.filter((p) => p.time >= "12:00" && p.time < "23:59");
  const midnight = programme.filter((p) => p.highlight);
  const after = programme.filter((p) => p.time < "12:00" && !p.highlight);

  return (
    <>
      <PageIntro
        title={
          <>
            Le programme <em className="italic text-champagne">heure par heure</em>
          </>
        }
        lede={`${formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase())}. Portes à ${formatTime(event.doorsOpen)}, louange à ${formatTime(event.start)}, fin vers ${formatTime(event.end)}.`}
        aside={<Photo src="/img/site/micro.jpg" alt="Un micro sur scène devant les lumières de la salle" ratio="4/3" priority sizes="(min-width: 1024px) 38vw, 100vw" />}
      >
        <Link href="/inscription" className="btn btn-primary">
          S&apos;inscrire à la soirée <Icon name="arrow" size={16} />
        </Link>
      </PageIntro>

      <section aria-labelledby="deroule" className="border-t border-line py-[clamp(4rem,10vh,7rem)]">
        <div className="wrap grid gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start">
            <h2 id="deroule" className="display text-title text-cream">
              Le déroulé
            </h2>
            <p className="mt-5 max-w-sm text-sand">
              Les horaires peuvent bouger de quelques minutes. Le compte à rebours, lui, tombe pile à minuit.
            </p>
          </div>

          <div className="grid gap-14">
            <Block title="La soirée" items={before} />
            <div className="relative overflow-hidden border border-terracotta/40 bg-[radial-gradient(80%_120%_at_100%_0%,rgb(201_102_63/0.16),transparent_70%)] p-6 sm:p-10">
              <p className="caps text-terracotta-bright">Minuit</p>
              <ol className="mt-6 grid gap-8">
                {midnight.map((m) => (
                  <li key={m.id} className="grid gap-2 sm:grid-cols-[9rem_1fr] sm:items-baseline">
                    <span className="display num text-6xl leading-none text-cream">{m.time.replace(":", "h")}</span>
                    <span>
                      <span className="display block text-3xl text-champagne">{m.title}</span>
                      <span className="block text-sand">{m.description}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <Block title="Après minuit" items={after} />
          </div>
        </div>
      </section>
    </>
  );
}

function Block({ title, items }: { title: string; items: { id: string; time: string; title: string; description: string }[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="caps mb-2 text-muted">{title}</p>
      <ol className="border-t border-line">
        {items.map((m) => (
          <li key={m.id} className="group grid grid-cols-[5.5rem_1fr] gap-4 border-b border-line py-6 sm:grid-cols-[9rem_1fr]">
            <span className="display num text-3xl text-champagne sm:text-4xl">{m.time.replace(":", "h")}</span>
            <span className="grid gap-1">
              <span className="text-lg text-cream">{m.title}</span>
              <span className="text-sand">{m.description}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
