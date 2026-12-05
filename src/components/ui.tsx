import Image from "next/image";
import Link from "next/link";
import { Icon } from "./Icon";

// Credits owed for the stand-in photos (CC BY-SA licences ask for them on the site).
// No longer displayed at the organizers' request: replace these photos before going live.
export const PHOTO_CREDITS =
  "Photographies : Secretlondon (CC BY-SA 4.0), Navaneeth Krishnan S (CC BY-SA 4.0), Adrian Scottow (CC BY-SA 2.0), David Monniaux (CC BY-SA 3.0), A S M Jobaer (CC BY-SA 4.0), Karina Carvalho (CC0), via Wikimedia Commons.";

/** The opening block of every inner page: one title, one sentence, optional action. */
export function PageIntro({
  title,
  lede,
  children,
  aside,
}: {
  title: React.ReactNode;
  lede: string;
  children?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <header className="relative overflow-hidden pt-[calc(var(--header-h)+clamp(3rem,9vh,6rem))] pb-[clamp(3rem,8vh,5rem)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(50% 70% at 85% 0%, rgb(201 102 63 / 0.13), transparent 70%)" }}
      />
      <div className="wrap grid items-end gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid gap-6">
          <h1 className="display enter text-display text-cream">{title}</h1>
          <p className="enter max-w-xl text-lg text-sand" style={{ "--i": 1 } as React.CSSProperties}>
            {lede}
          </p>
          {children && (
            <div className="enter flex flex-wrap gap-3" style={{ "--i": 2 } as React.CSSProperties}>
              {children}
            </div>
          )}
        </div>
        {aside && (
          <div className="enter" style={{ "--i": 2 } as React.CSSProperties}>
            {aside}
          </div>
        )}
      </div>
    </header>
  );
}

export function SectionHead({ title, lede, action }: { title: React.ReactNode; lede?: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-12 grid gap-6 md:mb-16 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-end">
      <h2 className="display text-title text-cream">{title}</h2>
      <div className="grid gap-5 md:justify-items-start">
        {lede && <p className="max-w-md text-sand">{lede}</p>}
        {action && (
          <Link href={action.href} className="btn btn-ghost">
            {action.label} <Icon name="arrow" size={16} />
          </Link>
        )}
      </div>
    </div>
  );
}

export function Photo({
  src,
  alt,
  ratio = "4/3",
  sizes = "(min-width: 1024px) 40vw, 100vw",
  priority,
  className = "",
}: {
  src: string;
  alt: string;
  ratio?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={`photo relative bg-ink-2 ${className}`} style={{ aspectRatio: ratio }}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={src.startsWith("/media/") || src.startsWith("http")} className="object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgb(230_210_168/0.08)]" />
    </div>
  );
}

export function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <span className="decoration-terracotta/60 underline decoration-dotted underline-offset-4" title="Information à confirmer par les organisateurs">
      {children}
    </span>
  );
}
