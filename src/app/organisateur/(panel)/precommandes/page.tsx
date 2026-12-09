import { read } from "@/lib/db";
import { formatDateTime, formatEuro } from "@/lib/format";
import { COURSE_LABEL } from "@/lib/menu";
import type { Preorder } from "@/lib/types";
import { AdminHeader, Badge, DataTable, Empty, iconButton } from "@/components/admin";
import { Icon } from "@/components/Icon";
import { setPreorderStatus } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

const TONE: Record<Preorder["status"], "ok" | "warn" | "off"> = { confirmée: "warn", servie: "ok", annulée: "off" };

export default async function Precommandes({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string }> }) {
  const { q = "", statut = "" } = await searchParams;
  const { preorders } = await read();
  const needle = q.trim().toLowerCase();
  const list = [...preorders]
    .reverse()
    .filter((o) => !statut || o.status === statut)
    .filter((o) => !needle || `${o.name} ${o.email} ${o.id}`.toLowerCase().includes(needle));
  const live = preorders.filter((o) => o.status !== "annulée");
  const total = live.reduce((n, o) => n + o.totalCents, 0);

  // Kitchen summary: how many of each dish to prepare, formulas included.
  const counts = new Map<string, { name: string; course: string; n: number }>();
  const add = (id: string, name: string, course: string, n: number) => {
    const c = counts.get(id) ?? { name, course, n: 0 };
    c.n += n;
    counts.set(id, c);
  };
  for (const o of live)
    for (const l of o.lines) {
      if (l.kind === "dish") add(l.dishId, l.name, l.course, l.quantity);
      else for (const c of l.choices) add(c.dishId, c.name, c.course, 1);
    }
  const order = ["entree", "plat", "dessert", "boisson"];
  const kitchen = [...counts.values()].sort((a, b) => order.indexOf(a.course) - order.indexOf(b.course) || b.n - a.n);

  return (
    <>
      <AdminHeader title="Pré-commandes" sub={`${live.length} pré-commandes · ${formatEuro(total)} à encaisser sur place`}>
        <a href="/organisateur/export/precommandes" download className="btn btn-ghost">
          Exporter en CSV
        </a>
      </AdminHeader>

      {kitchen.length > 0 && (
        <section aria-labelledby="t-cuisine" className="panel mb-8 p-6">
          <h2 id="t-cuisine" className="display mb-4 text-2xl text-cream">
            À préparer
          </h2>
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
            {kitchen.map((k) => (
              <li key={k.name + k.course} className="flex items-baseline justify-between gap-4 border-b border-line py-2">
                <span className="text-cream">
                  {k.name} <span className="text-sm text-muted">· {COURSE_LABEL[k.course as keyof typeof COURSE_LABEL]}</span>
                </span>
                <span className="display num text-2xl text-champagne">{k.n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="mb-6 flex flex-wrap gap-3" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Nom, email, numéro…" className="input max-w-sm flex-1" />
        <label htmlFor="statut" className="sr-only">
          Statut
        </label>
        <select id="statut" name="statut" defaultValue={statut} className="input w-auto">
          <option value="">Tous les statuts</option>
          <option value="confirmée">À servir</option>
          <option value="servie">Servies</option>
          <option value="annulée">Annulées</option>
        </select>
        <button className="btn btn-ghost">Filtrer</button>
      </form>

      {list.length === 0 ? (
        <Empty
          icon="plate"
          title={preorders.length ? "Aucun résultat" : "Aucune pré-commande"}
          text={preorders.length ? "Essayez un autre nom ou retirez le filtre." : "Les commandes passées sur la page Village des Saveurs apparaissent ici."}
        />
      ) : (
        <DataTable label="Liste des pré-commandes">
          <thead>
            <tr>
              <th scope="col">Nom</th>
              <th scope="col">Commande</th>
              <th scope="col">Total</th>
              <th scope="col">Numéro</th>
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
                  {o.note && <span className="block max-w-xs text-sm text-sand">« {o.note} »</span>}
                </td>
                <td className="text-sm">
                  <ul className="grid gap-1">
                    {o.lines.map((l, i) => (
                      <li key={i}>
                        {l.kind === "dish" ? (
                          <span className="text-cream">
                            {l.quantity} × {l.name}
                          </span>
                        ) : (
                          <>
                            <span className="text-cream">{l.name}</span>
                            <span className="block text-muted">{l.choices.map((c) => c.name).join(" · ")}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </td>
                <td className="whitespace-nowrap">{formatEuro(o.totalCents)}</td>
                <td className="text-champagne">
                  {o.status !== "annulée" ? (
                    <a href={`/village/recu/${o.token}`} target="_blank" rel="noopener" className="link" title="Ouvrir le reçu PDF">
                      {o.id.toUpperCase()}
                    </a>
                  ) : (
                    o.id.toUpperCase()
                  )}
                </td>
                <td className="text-sm text-muted">{formatDateTime(o.createdAt)}</td>
                <td>
                  <Badge tone={TONE[o.status]}>{o.status === "confirmée" ? "à servir" : o.status}</Badge>
                </td>
                <td>
                  <div className="flex justify-end gap-2">
                    {o.status !== "annulée" && (
                      <form action={setPreorderStatus}>
                        <input type="hidden" name="id" value={o.id} />
                        <input type="hidden" name="status" value={o.status === "servie" ? "confirmée" : "servie"} />
                        <button className={iconButton} aria-label={o.status === "servie" ? `Remettre la commande de ${o.name} à servir` : `Marquer la commande de ${o.name} comme servie`} title={o.status === "servie" ? "Remettre à servir" : "Marquer servie"}>
                          <Icon name={o.status === "servie" ? "close" : "check"} size={16} />
                        </button>
                      </form>
                    )}
                    <form action={setPreorderStatus}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="status" value={o.status === "annulée" ? "confirmée" : "annulée"} />
                      <button className={iconButton} aria-label={o.status === "annulée" ? `Rétablir la commande de ${o.name}` : `Annuler la commande de ${o.name}`} title={o.status === "annulée" ? "Rétablir" : "Annuler la commande"}>
                        <Icon name={o.status === "annulée" ? "plus" : "trash"} size={16} />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </>
  );
}
