import { read } from "@/lib/db";
import { formatDateTime, formatEuro } from "@/lib/format";
import { lapsed, statusLabel, ticketStock } from "@/lib/raffle";
import { stripeConfigured } from "@/lib/payments";
import type { TicketOrder } from "@/lib/types";
import { AdminHeader, Badge, DataTable, Empty, iconButton } from "@/components/admin";
import { Icon } from "@/components/Icon";
import { RepeatRows } from "../RepeatRows";
import { PhotoField } from "../PhotoField";
import { LOT_PHOTOS } from "@/lib/lot-photos";
import { saveLotPhoto, saveLots, saveRaffle, setTicketStatus } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

const TONE: Record<TicketOrder["status"], "ok" | "warn" | "off"> = { "en attente": "off", réservée: "warn", payée: "ok", annulée: "off" };
const check = "size-5 shrink-0 accent-[var(--color-terracotta)]";

export default async function TombolaAdmin({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string }> }) {
  const { q = "", statut = "" } = await searchParams;
  const { raffle, lots, ticketOrders } = await read();
  const { total, taken, left } = ticketStock(raffle, ticketOrders);
  const live = ticketOrders.filter((o) => o.status !== "annulée");
  const card = stripeConfigured();
  const webhook = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const paid = live.filter((o) => o.status === "payée").reduce((n, o) => n + o.amountCents, 0);
  const due = live.filter((o) => o.status === "réservée").reduce((n, o) => n + o.amountCents, 0);
  const needle = q.trim().toLowerCase().replace(/\s/g, "");
  const list = [...ticketOrders]
    .reverse()
    .filter((o) => !statut || o.status === statut)
    .filter((o) => !needle || `${o.name}${o.email}${o.id}${o.numbers.join("|")}`.toLowerCase().replace(/\s/g, "").includes(needle));

  return (
    <>
      <AdminHeader
        title="Tombola"
        sub={`${taken} tickets sur ${total} réservés · ${left} restants · ${formatEuro(paid)} encaissés · ${formatEuro(due)} à encaisser`}
      >
        <a href="/organisateur/export/tombola" download className="btn btn-ghost">
          Exporter en CSV
        </a>
      </AdminHeader>

      <section aria-labelledby="t-reglages" className="panel p-6">
        <h2 id="t-reglages" className="display mb-6 text-3xl text-cream">
          Les tickets
        </h2>
        <form action={saveRaffle} className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
            <div className="field">
              <label htmlFor="r-price">Prix du ticket (€)</label>
              <input id="r-price" name="price" inputMode="decimal" required defaultValue={String(raffle.priceCents / 100).replace(".", ",")} className="input" />
            </div>
            <div className="field">
              <label htmlFor="r-first">Premier numéro</label>
              <input id="r-first" name="firstTicket" type="number" min={1} required defaultValue={raffle.firstTicket} className="input" />
            </div>
            <div className="field">
              <label htmlFor="r-last">Dernier numéro</label>
              <input id="r-last" name="lastTicket" type="number" min={1} required defaultValue={raffle.lastTicket} className="input" />
            </div>
            <div className="field">
              <label htmlFor="r-max">Maximum par réservation</label>
              <input id="r-max" name="maxPerOrder" type="number" min={1} max={100} required defaultValue={raffle.maxPerOrder} className="input" />
            </div>
            <div className="field">
              <label htmlFor="r-draw">Heure du tirage</label>
              <input id="r-draw" name="drawTime" type="time" defaultValue={raffle.drawTime} className="input" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="r-pay">Règlement</label>
            <textarea id="r-pay" name="paymentNote" rows={2} defaultValue={raffle.paymentNote} className="input" />
            <p className="text-sm text-muted">Imprimé sur le PDF des tickets et repris dans l&apos;email.</p>
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-cream">
            <input type="checkbox" name="payOnline" defaultChecked={raffle.payOnline} className={`${check} mt-0.5`} />
            <span>
              Paiement en ligne par carte (Stripe)
              <span className="block text-sm text-muted">
                {!card
                  ? "Stripe n'est pas encore branché : les tickets se réservent et se règlent sur place. Ajoutez STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET dans Vercel pour l'activer."
                  : !webhook
                    ? "Stripe est branché, mais pas le webhook (STRIPE_WEBHOOK_SECRET) : les paiements sont confirmés au retour du client, et un paiement dont le client ne revient pas reste à vérifier dans Stripe."
                    : "Décoché, les tickets se réservent en ligne et se règlent sur place, comme avant."}
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-3 text-cream">
            <input type="checkbox" name="open" defaultChecked={raffle.open} className={check} />
            Réservation ouverte sur le site
          </label>
          <button className="btn btn-primary w-fit">Enregistrer les tickets</button>
        </form>
      </section>

      <section aria-labelledby="t-lots" className="mt-14">
        <h2 id="t-lots" className="display text-3xl text-cream">
          Les lots
        </h2>
        <p className="mb-6 mt-2 text-sand">Affichés sur le site dans cet ordre. La description est facultative.</p>
        <form action={saveLots} className="grid gap-6">
          <RepeatRows
            addLabel="Ajouter un lot"
            rows={lots.map((l) => ({ id: l.id, title: l.title, description: l.description }))}
            fields={[
              { name: "title", label: "Intitulé", width: "1.3fr" },
              { name: "description", label: "Description", type: "textarea", width: "2fr" },
            ]}
          />
          <button className="btn btn-primary w-fit">Enregistrer les lots</button>
        </form>
      </section>

      {lots.length > 0 && (
        <section aria-labelledby="t-photos" className="mt-14">
          <h2 id="t-photos" className="display text-3xl text-cream">
            Photos des lots
          </h2>
          <p className="mb-6 mt-2 text-sand">
            Chaque lot de départ a une photo d&apos;illustration proposée. Ajoutez la vraie photo du lot pour la remplacer : elle
            s&apos;affiche sur la boîte du lot et en grand quand on l&apos;ouvre. Les photos en hauteur rendent le mieux.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {lots.map((l, i) => (
              <form key={`${l.id}-${l.image}`} action={saveLotPhoto} className="panel grid content-start gap-4 p-5">
                <input type="hidden" name="id" value={l.id} />
                <p className="text-cream">
                  <span className="num mr-2 text-champagne">{String(i + 1).padStart(2, "0")}</span>
                  {l.title}
                </p>
                <PhotoField current={l.image} label="Photo du lot" fallback={LOT_PHOTOS[l.id]?.src} fallbackNote="Photo proposée : ajoutez la vôtre pour la remplacer" />
                <button className="btn btn-ghost w-fit">Enregistrer la photo</button>
              </form>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="t-resa" className="mt-14">
        <h2 id="t-resa" className="display mb-6 text-3xl text-cream">
          Les réservations
        </h2>
        <form className="mb-6 flex flex-wrap gap-3" role="search">
          <label htmlFor="q" className="sr-only">
            Rechercher
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Nom, email, réservation, numéro de ticket…" className="input max-w-sm flex-1" />
          <label htmlFor="statut" className="sr-only">
            Statut
          </label>
          <select id="statut" name="statut" defaultValue={statut} className="input w-auto">
            <option value="">Tous les statuts</option>
            <option value="en attente">Paiement par carte en cours</option>
            <option value="réservée">À encaisser</option>
            <option value="payée">Payées</option>
            <option value="annulée">Annulées</option>
          </select>
          <button className="btn btn-ghost">Filtrer</button>
        </form>

        {list.length === 0 ? (
          <Empty
            icon="gift"
            title={ticketOrders.length ? "Aucun résultat" : "Aucune réservation"}
            text={ticketOrders.length ? "Essayez un autre nom ou retirez le filtre." : "Les tickets réservés sur la page Tombola apparaissent ici."}
          />
        ) : (
          <DataTable label="Liste des réservations de tickets">
            <thead>
              <tr>
                <th scope="col">Nom</th>
                <th scope="col">Numéros</th>
                <th scope="col">Montant</th>
                <th scope="col">Réservation</th>
                <th scope="col">Reçue le</th>
                <th scope="col">Statut</th>
                <th scope="col" className="text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className={o.status === "annulée" ? "opacity-55" : ""}>
                  <td>
                    <span className="text-cream">{o.name}</span>
                    <a href={`mailto:${o.email}`} className="link block text-sm">
                      {o.email}
                    </a>
                  </td>
                  <td className="num max-w-56 text-cream">{o.numbers.join(", ")}</td>
                  <td className="whitespace-nowrap">{formatEuro(o.amountCents)}</td>
                  <td className="text-champagne">
                    {o.status === "payée" || o.status === "réservée" ? (
                      <a href={`/tombola/tickets/${o.token}`} target="_blank" rel="noopener" className="link" title="Ouvrir le PDF des tickets">
                        {o.id.toUpperCase()}
                      </a>
                    ) : (
                      o.id.toUpperCase()
                    )}
                  </td>
                  <td className="text-sm text-muted">{formatDateTime(o.createdAt)}</td>
                  <td>
                    <Badge tone={TONE[o.status]}>{statusLabel(o)}</Badge>
                    <span className="mt-1 block text-xs text-muted">{o.payment === "carte" ? "Carte" : "Sur place"}</span>
                  </td>
                  <td>
                    {o.status === "en attente" ? (
                      <p className="text-right text-xs text-muted">{lapsed(o) ? "Numéros libérés" : "Géré par Stripe"}</p>
                    ) : (
                    <div className="flex justify-end gap-2">
                      {o.status !== "annulée" && o.payment !== "carte" && (
                        <form action={setTicketStatus}>
                          <input type="hidden" name="id" value={o.id} />
                          <input type="hidden" name="status" value={o.status === "payée" ? "réservée" : "payée"} />
                          <button
                            className={iconButton}
                            aria-label={o.status === "payée" ? `Remettre les tickets de ${o.name} à encaisser` : `Marquer les tickets de ${o.name} comme payés`}
                            title={o.status === "payée" ? "Remettre à encaisser" : "Marquer payés"}
                          >
                            <Icon name={o.status === "payée" ? "close" : "check"} size={16} />
                          </button>
                        </form>
                      )}
                      <form action={setTicketStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value={o.status !== "annulée" ? "annulée" : o.payment === "carte" ? "payée" : "réservée"} />
                        <button
                          className={iconButton}
                          aria-label={o.status === "annulée" ? `Rétablir les tickets de ${o.name}` : `Annuler les tickets de ${o.name} et libérer leurs numéros`}
                          title={o.status === "annulée" ? "Rétablir" : o.payment === "carte" ? "Annuler et libérer les numéros (remboursez depuis Stripe)" : "Annuler et libérer les numéros"}
                        >
                          <Icon name={o.status === "annulée" ? "plus" : "trash"} size={16} />
                        </button>
                      </form>
                    </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </section>
    </>
  );
}
