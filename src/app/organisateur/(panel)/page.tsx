import Link from "next/link";
import { read } from "@/lib/db";
import { ticketStock } from "@/lib/raffle";
import { formatDateTime, formatEuro, formatLongDate } from "@/lib/format";
import { paymentsLive } from "@/lib/payments";
import { AdminHeader, Empty, Stat } from "@/components/admin";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

function daysUntil(date: string) {
  return Math.ceil((new Date(`${date}T20:00:00`).getTime() - Date.now()) / 86_400_000);
}

function byDay<T extends { createdAt: string }>(items: T[], days: number, weight: (x: T) => number) {
  const out: { day: string; label: string; value: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({
      day: key,
      label: new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(d),
      value: items.filter((x) => x.createdAt.slice(0, 10) === key).reduce((n, x) => n + weight(x), 0),
    });
  }
  return out;
}

export default async function Dashboard() {
  const { event, registrations, raffleOrders, vendors, prizes } = await read();
  const confirmed = registrations.filter((r) => r.status === "confirmée");
  const people = confirmed.reduce((n, r) => n + r.guests, 0);
  const paid = raffleOrders.filter((o) => o.status === "payée");
  const tickets = ticketStock({ event, raffleOrders }).sold;
  const revenue = paid.reduce((n, o) => n + o.amountCents, 0);
  const pending = raffleOrders.filter((o) => o.status === "en attente").length;
  const fill = Math.round((people / event.capacity) * 100);
  const series = byDay(confirmed, 14, (r) => r.guests);
  const max = Math.max(1, ...series.map((s) => s.value));
  const daysLeft = daysUntil(event.date);

  return (
    <>
      <AdminHeader
        title="Tableau de bord"
        sub={`${formatLongDate(event.date).replace(/^./, (c) => c.toUpperCase())}${daysLeft > 0 ? ` · J-${daysLeft}` : ""}`}
      >
        {!paymentsLive() && (
          <span className="inline-flex items-center rounded-full border border-terracotta/50 px-3 py-1 text-sm text-terracotta-bright">
            Paiements en mode démonstration
          </span>
        )}
      </AdminHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Personnes inscrites" value={String(people)} detail={`${confirmed.length} inscriptions · ${fill} % de la salle`} href="/organisateur/inscriptions" />
        <Stat label="Tickets vendus" value={String(tickets)} detail={`${paid.length} commandes payées${pending ? ` · ${pending} en attente` : ""}`} href="/organisateur/tombola" />
        <Stat label="Recette tombola" value={formatEuro(revenue)} detail={`${formatEuro(event.ticketPriceCents)} le ticket`} href="/organisateur/tombola" />
        <Stat label="Prestataires au Village" value={String(vendors.length)} detail={`${prizes.length} lots à la tombola`} href="/organisateur/prestataires" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="panel p-6" aria-labelledby="chart-t">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="chart-t" className="display text-2xl text-cream">
              Personnes inscrites par jour
            </h2>
            <p className="text-sm text-muted">14 derniers jours</p>
          </div>
          <div className="mt-8 flex h-48 items-end gap-1.5" role="img" aria-label={series.map((s) => `${s.label} : ${s.value}`).join(", ")}>
            {series.map((s) => (
              <div key={s.day} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className="min-h-px rounded-t-[2px] bg-terracotta/80 transition-colors group-hover:bg-terracotta-bright"
                  style={{ height: `${(s.value / max) * 100}%` }}
                />
                <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded-[2px] bg-ink-3 px-1.5 py-0.5 text-xs text-cream opacity-0 transition-opacity group-hover:opacity-100">
                  {s.value}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between text-xs text-muted">
            <span>{series[0].label}</span>
            <span>{series.at(-1)!.label}</span>
          </div>
        </section>

        <section className="panel p-6" aria-labelledby="fill-t">
          <h2 id="fill-t" className="display text-2xl text-cream">
            Remplissage de la salle
          </h2>
          <p className="display num mt-6 text-6xl text-cream">
            {people}
            <span className="text-2xl text-muted"> / {event.capacity}</span>
          </p>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-ink-3" role="progressbar" aria-valuenow={fill} aria-valuemin={0} aria-valuemax={100} aria-label="Remplissage">
            <div className="h-full rounded-full bg-champagne" style={{ width: `${Math.min(100, fill)}%` }} />
          </div>
          <p className="mt-3 text-sm text-sand">{Math.max(0, event.capacity - people)} places restantes</p>
        </section>
      </div>

      <section className="mt-10" aria-labelledby="recent-t">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="recent-t" className="display text-2xl text-cream">
            Dernières inscriptions
          </h2>
          <Link href="/organisateur/inscriptions" className="link text-sm">
            Tout voir
          </Link>
        </div>
        {registrations.length === 0 ? (
          <Empty icon="users" title="Aucune inscription pour l'instant" text="Les inscriptions envoyées depuis le site apparaissent ici en temps réel." />
        ) : (
          <ul className="border-t border-line">
            {[...registrations].reverse().slice(0, 6).map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line py-3.5">
                <span className="text-cream">
                  {r.firstName} {r.lastName}
                  <span className="ml-3 text-sm text-muted">{r.guests} pers.</span>
                </span>
                <span className="num text-sm text-muted">{formatDateTime(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
