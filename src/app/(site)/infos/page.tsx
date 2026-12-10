import type { Metadata } from "next";
import Link from "next/link";
import { readContent } from "@/lib/db";
import { formatLongDate, formatTime, isPlaceholder } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { Placeholder } from "@/components/ui";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export const metadata: Metadata = {
  title: "Infos pratiques",
  description: "Adresse, accès, transports, stationnement et contacts pour venir à la Nuit de la Traversée.",
};

export default async function InfosPage() {
  const { event } = await readContent();
  const addressKnown = !isPlaceholder(event.street) && !isPlaceholder(event.city);
  const mapUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(`${event.street}, ${event.city}`)}`;

  const rows = [
    { icon: "access", title: "Accès", body: [event.access] },
    { icon: "train", title: "Transports", body: event.transport },
    { icon: "car", title: "Stationnement", body: [event.parking] },
  ];

  return (
    <>
      {/* The address, set large: the one thing people come here for */}
      <section className="relative pt-[calc(var(--header-h)+clamp(3rem,8vh,5rem))] pb-[clamp(4rem,10vh,6rem)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: "radial-gradient(50% 70% at 80% 10%, rgb(201 102 63 / 0.14), transparent 70%)" }}
        />
        <div className="wrap grid gap-12">
          <p className="caps enter text-champagne">Infos pratiques</p>
          <h1 className="display enter text-display max-w-5xl text-cream" style={{ "--i": 1 } as React.CSSProperties}>
            {isPlaceholder(event.venueName) ? <Placeholder>{event.venueName}</Placeholder> : event.venueName}
            <span className="block text-champagne/90">
              {isPlaceholder(event.city) ? <Placeholder>{event.city}</Placeholder> : event.city}
            </span>
          </h1>
          <div className="enter grid gap-8 border-t border-line pt-8 md:grid-cols-3" style={{ "--i": 2 } as React.CSSProperties}>
            <Fact icon="calendar" label="Date" value={formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase())} />
            <Fact icon="clock" label="Horaires" value={`Portes ${formatTime(event.doorsOpen)} · fin vers ${formatTime(event.end)}`} />
            <Fact icon="pin" label="Adresse" value={event.street} />
          </div>
          <div className="enter flex flex-wrap gap-3" style={{ "--i": 3 } as React.CSSProperties}>
            {addressKnown ? (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                Voir l&apos;itinéraire <Icon name="external" size={16} />
              </a>
            ) : (
              <span className="btn btn-ghost pointer-events-none opacity-60" aria-disabled>
                Itinéraire bientôt disponible
              </span>
            )}
            <a href="/api/calendrier" className="btn btn-ghost">
              Ajouter à mon agenda <Icon name="calendar" size={16} />
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="venir" className="border-t border-line bg-ink-1 py-[clamp(4rem,10vh,6.5rem)]">
        <div className="wrap grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 id="venir" className="display text-title text-cream">
            Venir et repartir
          </h2>
          <div className="grid gap-px bg-line sm:grid-cols-3">
            {rows.map((r) => (
              <div key={r.title} className="grid content-start gap-4 bg-ink-1 p-6 sm:pr-8">
                <Icon name={r.icon} size={24} className="text-champagne" />
                <h3 className="display text-2xl text-cream">{r.title}</h3>
                {r.body.map((b) => (
                  <p key={b} className="text-sand">
                    {b}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="joindre" className="border-t border-line py-[clamp(4rem,10vh,6.5rem)]">
        <div className="wrap grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 id="joindre" className="display text-title text-cream">
            Joindre l&apos;équipe
          </h2>
          <div className="grid gap-8 sm:grid-cols-2">
            <a href={`mailto:${event.contactEmail}`} className="lift panel grid gap-3 p-6">
              <Icon name="mail" size={22} className="text-champagne" />
              <span className="caps text-muted">Email</span>
              <span className="break-all text-cream">{event.contactEmail}</span>
            </a>
            <div className="panel grid gap-3 p-6">
              <Icon name="phone" size={22} className="text-champagne" />
              <span className="caps text-muted">Téléphone</span>
              <span className="text-cream">{event.contactPhone}</span>
            </div>
            <p className="text-sand sm:col-span-2">
              Une question qui revient souvent ? La réponse est peut-être déjà dans{" "}
              <Link href="/contact" className="link">
                les questions fréquentes
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

function Fact({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-start gap-4">
      <Icon name={icon} size={20} className="mt-1 shrink-0 text-champagne" />
      <div>
        <p className="caps text-muted">{label}</p>
        <p className="num mt-1 text-lg text-cream">{isPlaceholder(value) ? <Placeholder>{value}</Placeholder> : value}</p>
      </div>
    </div>
  );
}
