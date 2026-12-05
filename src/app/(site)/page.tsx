import Link from "next/link";
import { read } from "@/lib/db";
import { vendorImage } from "@/lib/vendors";
import { formatEuro, formatLongDate, formatShortDate, formatTime } from "@/lib/format";
import { Hero } from "@/components/hero/Hero";
import { Countdown } from "@/components/Countdown";
import { Icon } from "@/components/Icon";
import { Photo, SectionHead } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function Home() {
  const { event, programme, vendors, prizes } = await read();
  const keyMoments = programme.filter((p) => ["20:30", "23:30", "23:59", "00:00", "00:30"].includes(p.time));
  const [lead, ...rest] = vendors;

  return (
    <>
      <Hero
        dateLabel={`${formatShortDate(event.date)} · ${formatTime(event.doorsOpen)} → ${formatTime(event.end)}`}
        facts={[
          { icon: "calendar", label: "Date", value: formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase()) },
          { icon: "clock", label: "Horaires", value: `Portes ${formatTime(event.doorsOpen)} · Louange ${formatTime(event.start)}` },
          { icon: "pin", label: "Lieu", value: `${event.venueName}, ${event.city}` },
        ]}
      />

      {/* Minuit: the moment the whole night turns on */}
      <section className="relative border-t border-line py-[clamp(5rem,12vh,8rem)]">
        <div className="wrap grid gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
          <div className="grid content-start gap-8">
            <h2 className="display text-title text-cream">
              Le programme de la nuit, <em className="italic text-champagne">jusqu&apos;à minuit</em> et au-delà
            </h2>
            <p className="max-w-lg text-sand">
              Chorales, prière et louange s&apos;enchaînent jusqu&apos;au compte à rebours. À minuit, toute la salle
              passe en {Number(event.date.slice(0, 4)) + 1} en chantant.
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
        <div className="wrap">
          <SectionHead
            title={<>Le Village des Saveurs</>}
            lede="Traiteur, cafétéria, bar à cocktails et douceurs : de quoi dîner, se réchauffer et trinquer toute la nuit."
            action={{ href: "/village", label: "Découvrir le Village" }}
          />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <Link href={`/village#${lead.id}`} className="group grid gap-4">
              <Photo src={vendorImage(lead)} alt={lead.name} ratio="4/3" priority={false} sizes="(min-width: 1024px) 55vw, 100vw" />
              <span className="flex items-baseline justify-between gap-4">
                <span className="display text-3xl text-cream transition-colors group-hover:text-champagne">{lead.name}</span>
                <span className="caps text-muted">{lead.offer[0]}</span>
              </span>
            </Link>
            <div className="grid gap-5 sm:grid-cols-3 lg:grid-cols-1">
              {rest.map((v) => (
                <Link key={v.id} href={`/village#${v.id}`} className="group grid items-center gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
                  <Photo src={vendorImage(v)} alt={v.name} ratio="3/2" sizes="(min-width: 1024px) 20vw, 33vw" />
                  <span className="grid gap-1">
                    <span className="display text-2xl text-cream transition-colors group-hover:text-champagne">{v.name}</span>
                    <span className="text-sm text-muted">{v.offer.slice(0, 2).join(" · ")}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tombola */}
      <section className="border-t border-line py-[clamp(5rem,12vh,8rem)]">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <Photo src="/img/site/etincelle-960.jpg" alt="Un cierge magique scintille dans la nuit" ratio="4/5" className="max-lg:aspect-[4/3]!" sizes="(min-width: 1024px) 45vw, 100vw" />
          <div className="grid gap-8">
            <h2 className="display text-title text-cream">
              La tombola de minuit, <em className="italic text-champagne">{formatEuro(event.ticketPriceCents)} le ticket</em>
            </h2>
            <p className="max-w-md text-sand">
              Le tirage a lieu sur scène à {formatTime(event.drawTime)}. Pour participer, prenez contact avec
              l&apos;organisation.
            </p>
            <ul className="border-t border-line">
              {prizes.slice(0, 4).map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-6 border-b border-line py-4">
                  <span className="text-cream">{p.title}</span>
                  <span className="caps shrink-0 text-muted">{p.rank === 1 ? "1er lot" : `${p.rank}e lot`}</span>
                </li>
              ))}
            </ul>
            <Link href="/tombola" className="btn btn-primary w-fit">
              Voir les lots <Icon name="arrow" size={16} />
            </Link>
          </div>
        </div>
      </section>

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
