import Link from "next/link";
import { Icon } from "../Icon";
import { Drum } from "./Drum";

export type HeroFact = { icon: string; label: string; value: string; detail?: string };

export function Hero({ dateLabel, facts }: { dateLabel: string; facts: HeroFact[] }) {
  return (
    <section
      aria-label="Présentation de la soirée"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-[var(--header-h)]"
    >
      {/* Light falling on the stage */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60% 55% at 72% 42%, rgb(201 102 63 / 0.16), transparent 70%), radial-gradient(40% 40% at 20% 10%, rgb(230 210 168 / 0.07), transparent 70%), linear-gradient(180deg, #0a0908 0%, #100d0b 60%, #0a0908 100%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[var(--header-h)] -z-10 h-px bg-line" />

      <div className="wrap relative grid flex-1 grid-rows-[auto_1fr] items-center gap-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-rows-1 lg:gap-8 lg:py-10">
        {/* Words */}
        <div className="relative z-10 order-2 grid content-center gap-7 lg:order-1">
          <p className="caps enter text-champagne" style={{ "--i": 0 } as React.CSSProperties}>
            {dateLabel}
          </p>
          <h1 className="display enter text-display text-cream" style={{ "--i": 1 } as React.CSSProperties}>
            Nuit de la <em className="font-normal italic text-champagne">Traversée</em>
          </h1>
          <p className="enter max-w-md text-lg text-sand" style={{ "--i": 2 } as React.CSSProperties}>
            Louange, Danse, Prière et Communion fraternelle
          </p>
          <div className="enter flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            <Link href="/inscription" className="btn btn-primary">
              S&apos;inscrire à la soirée <Icon name="arrow" size={16} />
            </Link>
            <Link href="/programme" className="btn btn-ghost">
              Voir le programme
            </Link>
          </div>
        </div>

        {/* Photo drum */}
        <Drum className="enter order-1 h-[clamp(220px,38svh,420px)] max-lg:-mx-[clamp(1.25rem,4vw,3.5rem)] lg:order-2 lg:h-[min(76svh,720px)]" />
      </div>

      {/* Facts row along the foot of the hero */}
      <div className="relative z-10 border-t border-line bg-ink/40 backdrop-blur-sm">
        <div className="wrap grid gap-x-8 sm:grid-cols-3">
          {facts.map((f, i) => (
            <div key={f.label} className="enter flex items-center gap-4 border-b border-line py-4 last:border-b-0 sm:border-b-0 sm:py-6" style={{ "--i": 4 + i } as React.CSSProperties}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-champagne">
                <Icon name={f.icon} size={18} />
              </span>
              <div className="min-w-0">
                <p className="caps text-[0.64rem] text-muted">{f.label}</p>
                <p className="num text-cream">{f.value}</p>
                {f.detail && <p className="text-sm text-sand">{f.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
