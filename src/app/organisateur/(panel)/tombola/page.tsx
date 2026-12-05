import { read } from "@/lib/db";
import { formatDateTime, formatEuro } from "@/lib/format";
import { isHeld, ticketStock } from "@/lib/raffle";
import { AdminHeader, Badge, DataTable, Empty, Stat, iconButton } from "@/components/admin";
import { Icon } from "@/components/Icon";
import type { Prize } from "@/lib/types";
import { PhotoField } from "../PhotoField";
import { cancelOrder, deletePrize, markPaidManually, savePrize } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function TombolaAdmin() {
  const db = await read();
  const { raffleOrders, prizes, event } = db;
  const stock = ticketStock(db);
  const paid = raffleOrders.filter((o) => o.status === "payée");
  const tickets = stock.sold;
  const revenue = paid.reduce((n, o) => n + o.amountCents, 0);
  const pending = raffleOrders.filter((o) => isHeld(o));
  const orders = [...raffleOrders].reverse();

  return (
    <>
      <AdminHeader title="Tombola" sub={`${formatEuro(event.ticketPriceCents)} le ticket · ${event.maxTicketsPerOrder} tickets au maximum par commande`}>
        <a href="/organisateur/export/tombola" download className="btn btn-ghost">
          Exporter en CSV
        </a>
      </AdminHeader>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Tickets vendus" value={String(tickets)} detail={`${paid.length} commandes payées`} />
        <Stat label="Recette" value={formatEuro(revenue)} />
        <Stat label="Tickets restants" value={String(stock.left)} detail={`Sur ${stock.total}, numéros ${event.firstTicket} à ${event.lastTicket}${pending.length ? ` · ${stock.held} en cours de paiement` : ""}`} />
      </div>

      <section className="mt-12" aria-labelledby="orders-t">
        <h2 id="orders-t" className="display mb-4 text-3xl text-cream">
          Commandes
        </h2>
        {orders.length === 0 ? (
          <Empty icon="ticket" title="Aucune commande" text="Les achats de tickets faits sur le site apparaissent ici, avec les numéros attribués." />
        ) : (
          <DataTable label="Commandes de tickets">
            <thead>
              <tr>
                <th scope="col">Acheteur</th>
                <th scope="col">Tickets</th>
                <th scope="col">Montant</th>
                <th scope="col">Numéros</th>
                <th scope="col">Date</th>
                <th scope="col">Statut</th>
                <th scope="col" className="text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className={o.status === "annulée" ? "opacity-55" : ""}>
                  <td>
                    <span className="text-cream">{o.name}</span>
                    <a href={`mailto:${o.email}`} className="link block w-fit text-sm">
                      {o.email}
                    </a>
                  </td>
                  <td>{o.quantity}</td>
                  <td>{formatEuro(o.amountCents)}</td>
                  <td className="max-w-[16rem] text-sm text-champagne">
                    {o.token && o.ticketNumbers.length > 0 ? (
                      <a href={`/tombola/tickets/${o.token}`} target="_blank" rel="noopener" className="link" title="Ouvrir le PDF des tickets">
                        {o.ticketNumbers.join(", ")}
                      </a>
                    ) : (
                      o.ticketNumbers.join(", ") || "—"
                    )}
                  </td>
                  <td className="text-sm text-muted">{formatDateTime(o.createdAt)}</td>
                  <td>
                    <Badge tone={o.status === "payée" ? "ok" : isHeld(o) ? "warn" : "off"}>
                      {o.status === "en attente" && !isHeld(o) ? "expirée" : o.status}
                    </Badge>
                    <span className="mt-1 block text-xs text-muted">{o.providerRef === "manuel" ? "manuel" : o.provider}</span>
                  </td>
                  <td>
                    {o.status === "en attente" && (
                      <div className="flex justify-end gap-2">
                        <form action={markPaidManually}>
                          <input type="hidden" name="id" value={o.id} />
                          <button className={iconButton} aria-label={`Marquer la commande de ${o.name} comme payée`} title="Marquer payée (espèces, virement)">
                            <Icon name="check" size={16} />
                          </button>
                        </form>
                        <form action={cancelOrder}>
                          <input type="hidden" name="id" value={o.id} />
                          <button className={iconButton} aria-label={`Annuler la commande de ${o.name}`} title="Annuler la commande">
                            <Icon name="close" size={16} />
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

      <section className="mt-14" aria-labelledby="lots-t">
        <h2 id="lots-t" className="display text-3xl text-cream">
          Les lots
        </h2>
        <p className="mb-6 mt-2 text-sand">Le rang fixe l&apos;ordre des lots sur le site. Chaque lot s&apos;enregistre séparément.</p>
        <div className="grid gap-6">
          {[...prizes]
            .sort((a, b) => a.rank - b.rank)
            .map((p) => (
              <div key={p.id} className="panel p-6">
                <PrizeForm prize={p} count={prizes.length} />
              </div>
            ))}
          <details className="group panel">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-6 text-champagne [&::-webkit-details-marker]:hidden">
              <Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /> Ajouter un lot
            </summary>
            <div className="border-t border-line p-6">
              <PrizeForm count={prizes.length + 1} />
            </div>
          </details>
        </div>
      </section>
    </>
  );
}

function PrizeForm({ prize, count }: { prize?: Prize; count: number }) {
  const k = prize?.id ?? "new";
  return (
    <form action={savePrize} className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <input type="hidden" name="id" value={prize?.id ?? ""} />
      <PhotoField key={prize?.image ?? "new"} current={prize?.image} label="Photo du lot" />
      <div className="grid content-start gap-5">
        <div className="grid gap-5 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <div className="field">
            <label htmlFor={`rank-${k}`}>Rang</label>
            <input id={`rank-${k}`} name="rank" type="number" min={1} max={count} defaultValue={prize?.rank ?? count} className="input" />
          </div>
          <div className="field">
            <label htmlFor={`title-${k}`}>Lot</label>
            <input id={`title-${k}`} name="title" required defaultValue={prize?.title} className="input" />
          </div>
        </div>
        <div className="field">
          <label htmlFor={`desc-${k}`}>Description</label>
          <textarea id={`desc-${k}`} name="description" rows={3} defaultValue={prize?.description} className="input" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary">{prize ? "Enregistrer le lot" : "Ajouter le lot"}</button>
          {prize && (
            <button formAction={deletePrize} formNoValidate className="btn btn-ghost !text-danger">
              Supprimer le lot
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
