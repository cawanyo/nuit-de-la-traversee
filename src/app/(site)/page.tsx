import Link from "next/link";
import { readContent } from "@/lib/db";
import { CATERER_PHOTO, formulaOrderable } from "@/lib/menu";
import { formatEuro, formatLongDate, formatShortDate, formatTime, isPlaceholder } from "@/lib/format";
import { Hero } from "@/components/hero/Hero";
import { Countdown } from "@/components/Countdown";
import { Icon } from "@/components/Icon";
import { Photo } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function Home() {
  const { event, programme, caterer, menu, formulas, raffle, lots } = await readContent();
  const keyMoments = programme.filter((p) => ["20:30", "23:30", "23:59", "00:00", "00:30"].includes(p.time));
  const sets = formulas.filter((f) => formulaOrderable(f, menu)).slice(0, 3);

  return (
    <>
      <Hero
        dateLabel={`${formatShortDate(event.date)} · ${formatTime(event.doorsOpen)} → ${formatTime(event.end)}`}
        facts={[
          { icon: "calendar", label: "Date", value: formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase()) },
          { icon: "clock", label: "Horaires", value: `De ${formatTime(event.doorsOpen)} à ${formatTime(event.end)}` },
          { icon: "pin", label: "Lieu", value: event.venueName, detail: [event.street, event.city].filter((v) => v && !isPlaceholder(v)).join(", ") || undefined },
        ]}
      />

      {/* Minuit: the moment the whole night turns on */}
      <section className="relative border-t border-line py-[clamp(5rem,12vh,8rem)]">
        <div className="wrap grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-8">
            <h2 className="display text-title text-cream">
              Le programme de la nuit, <em className="italic text-champagne">jusqu&apos;à minuit</em> et au-delà
            </h2>
            <p className="max-w-lg text-sand">
              Rentrons dans la nouvelle année dans l&apos;action de grâce. La soirée est ouverte à tous, mais l&apos;inscription est obligatoire.
            </p>
            <Countdown date={event.date} />
          </div>
          <div className="grid content-start">
            <ol className="border-t border-line">
              {keyMoments.map((m) => (
                <li key={m.id} className="grid grid-cols-[5.5rem_1fr] items-baseline gap-4 border-b border-line py-5">
                  <span className={`display num text-3xl ${m.highlight ? "text-terracotta-bright" : "text-champagne"}`}>
                    {m.time.replace(":", "h")}
                  </span>
                  <span>
                    <span className="block text-cream">{m.title}</span>
                    <span className="block text-sm text-muted">{m.description}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/programme" className="btn btn-ghost mt-8 w-fit">
              Voir tout le programme <Icon name="arrow" size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Village des Saveurs */}
      <section className="border-t border-line bg-ink-1 py-[clamp(5rem,12vh,8rem)]">
        <div className="wrap grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20">
          <Photo src={caterer.image || CATERER_PHOTO} alt={caterer.name} ratio="4/3" sizes="(min-width: 1024px) 50vw, 100vw" />
          <div className="grid min-w-0 gap-8">
            <h2 className="display text-title text-cream">
              Le Village des Saveurs, <em className="italic text-champagne">votre repas réservé</em>
            </h2>
            <p className="max-w-md text-sand">
              {caterer.name} sert entrées, plats, desserts et boissons toute la soirée. Pré-commandez en ligne, recevez votre reçu
              et réglez sur place.
            </p>
            {sets.length > 0 && (
              <ul className="border-t border-line">
                {sets.map((f) => (
                  <li key={f.id} className="flex items-baseline justify-between gap-6 border-b border-line py-4">
                    <span className="text-cream">{f.name}</span>
                    <span className="num shrink-0 text-champagne">{formatEuro(f.priceCents)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/village" className="btn btn-primary w-full px-4 tracking-[0.16em] sm:w-fit sm:px-6 sm:tracking-[0.24em]">
              {caterer.preorderOpen ? (
                <span>
                  Voir le menu et <span className="whitespace-nowrap">pré-commander</span>
                </span>
              ) : (
                "Voir le menu"
              )} <Icon name="arrow" size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* Tombola */}
      {lots.length > 0 && (
        <section className="border-t border-line py-[clamp(5rem,12vh,8rem)]">
          <div className="wrap grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20">
            <div className="grid min-w-0 gap-8">
              <h2 className="display text-title text-cream">
                La tombola, <em className="italic text-champagne">{lots.length} lots à gagner</em>
              </h2>
              <p className="max-w-md text-sand">
                {formatEuro(raffle.priceCents)} le ticket, numéros {raffle.firstTicket} à {raffle.lastTicket}. Réservez en ligne, vos
                numéros arrivent par email, et vous réglez sur place.
              </p>
              <Link href="/tombola" className="btn btn-primary w-full px-4 tracking-[0.16em] sm:w-fit sm:px-6 sm:tracking-[0.24em]">
                Voir les lots <Icon name="arrow" size={16} />
              </Link>
            </div>
            <ul className="border-t border-line">
              {lots.slice(0, 5).map((l, i) => (
                <li key={l.id} className="grid grid-cols-[2.75rem_1fr] items-baseline gap-3 border-b border-line py-4">
                  <span className="display num text-2xl text-champagne">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-cream">{l.title}</span>
                </li>
              ))}
              {lots.length > 5 && (
                <li className="py-4 text-sm text-muted">
                  Et {lots.length - 5} autre{lots.length - 5 > 1 ? "s" : ""}, à découvrir sur la page Tombola.
                </li>
              )}
            </ul>
          </div>
        </section>
      )}

      {/* Close */}
      <section className="relative overflow-hidden border-t border-line py-[clamp(6rem,16vh,10rem)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: "radial-gradient(45% 80% at 50% 100%, rgb(201 102 63 / 0.18), transparent 70%)" }}
        />
        <div className="wrap grid justify-items-center gap-8 text-center">
          <h2 className="display max-w-4xl text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.98] text-cream">
            Gardez votre place pour <em className="italic text-champagne">la Traversée</em>
          </h2>
          <p className="max-w-lg text-sand">
            L&apos;inscription prend deux minutes, sans créer de compte. La confirmation arrive par email.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/inscription" className="btn btn-primary">
              S&apos;inscrire à la soirée <Icon name="arrow" size={16} />
            </Link>
            <Link href="/infos" className="btn btn-ghost">
              Venir à la soirée
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
