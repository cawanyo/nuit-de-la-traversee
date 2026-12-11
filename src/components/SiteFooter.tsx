import Link from "next/link";
import { readContent } from "@/lib/db";
import { formatLongDate, formatTime } from "@/lib/format";
import { Wordmark } from "./Wordmark";

export async function SiteFooter() {
  const { event } = await readContent();
  return (
    <footer className="border-t border-line bg-ink">
      <div className="wrap grid gap-12 py-16 md:grid-cols-[1.3fr_1fr] md:py-20">
        <div className="grid content-start gap-6">
          <Wordmark />
          <p className="display max-w-sm text-3xl leading-tight text-cream">
            On entre dans la nouvelle année avec des actions de grâce.
          </p>
          <Link href="/inscription" className="btn btn-primary w-fit">
            S&apos;inscrire à la soirée
          </Link>
        </div>
        <div className="grid content-start gap-2 text-sand">
          <p className="caps mb-3 text-muted">La soirée</p>
          <p className="first-letter:uppercase">{formatLongDate(event.date)}</p>
          <p className="num">
            Portes {formatTime(event.doorsOpen)} · Fin vers {formatTime(event.end)}
          </p>
          <p>{event.venueName}</p>
          <p>{event.city}</p>
          <p>{event.contactPhone}</p>
          {/* <a href={`mailto:${event.contactEmail}`} className="link mt-3 w-fit">
            {event.contactEmail}
          </a> */}
        </div>
      </div>
      <div className="wrap flex flex-col gap-4 border-t border-line py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>© {event.date.slice(0, 4)} Nuit de la Traversée</p>
        <Link href="/organisateur" className="flex min-h-11 items-center transition-colors hover:text-champagne">
          Espace organisateur
        </Link>
      </div>
    </footer>
  );
}
