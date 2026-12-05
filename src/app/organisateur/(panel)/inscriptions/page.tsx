import { read } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { AdminHeader, Badge, DataTable, Empty, iconButton } from "@/components/admin";
import { Icon } from "@/components/Icon";
import { setRegistrationStatus, toggleCheckIn } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function Inscriptions({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string }> }) {
  const { q = "", statut = "" } = await searchParams;
  const { registrations } = await read();
  const needle = q.trim().toLowerCase();
  const list = [...registrations]
    .reverse()
    .filter((r) => !statut || r.status === statut)
    .filter((r) => !needle || `${r.firstName} ${r.lastName} ${r.email} ${r.id} ${r.church ?? ""}`.toLowerCase().includes(needle));
  const confirmed = registrations.filter((r) => r.status === "confirmée");
  const people = confirmed.reduce((n, r) => n + r.guests, 0);
  const arrived = confirmed.filter((r) => r.checkedIn).reduce((n, r) => n + r.guests, 0);

  return (
    <>
      <AdminHeader title="Inscriptions" sub={`${confirmed.length} inscriptions confirmées · ${people} personnes · ${arrived} arrivées`}>
        <a href="/organisateur/export/inscriptions" download className="btn btn-ghost">
          Exporter en CSV
        </a>
      </AdminHeader>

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
          <option value="confirmée">Confirmées</option>
          <option value="annulée">Annulées</option>
        </select>
        <button className="btn btn-ghost">Filtrer</button>
      </form>

      {list.length === 0 ? (
        <Empty icon="users" title={registrations.length ? "Aucun résultat" : "Aucune inscription"} text={registrations.length ? "Essayez un autre nom ou retirez le filtre." : "Partagez la page Inscription : chaque envoi apparaît ici."} />
      ) : (
        <DataTable label="Liste des inscriptions">
          <thead>
            <tr>
              <th scope="col">Nom</th>
              <th scope="col">Contact</th>
              <th scope="col">Pers.</th>
              <th scope="col">Numéro</th>
              <th scope="col">Reçue le</th>
              <th scope="col">Statut</th>
              <th scope="col" className="text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className={r.status === "annulée" ? "opacity-55" : ""}>
                <td>
                  <span className="text-cream">
                    {r.firstName} {r.lastName}
                  </span>
                  {r.church && <span className="block text-sm text-muted">{r.church}</span>}
                  {r.note && <span className="block max-w-xs text-sm text-sand">« {r.note} »</span>}
                </td>
                <td>
                  <a href={`mailto:${r.email}`} className="link text-sm">
                    {r.email}
                  </a>
                  {r.phone && <span className="block text-sm text-muted">{r.phone}</span>}
                </td>
                <td>{r.guests}</td>
                <td className="text-champagne">
                  {r.token && r.status === "confirmée" ? (
                    <a href={`/inscription/billet/${r.token}`} target="_blank" rel="noopener" className="link" title="Ouvrir le PDF d'inscription">
                      {r.id.toUpperCase()}
                    </a>
                  ) : (
                    r.id.toUpperCase()
                  )}
                </td>
                <td className="text-sm text-muted">{formatDateTime(r.createdAt)}</td>
                <td>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={r.status === "confirmée" ? "ok" : "off"}>{r.status}</Badge>
                    {r.checkedIn && <Badge tone="warn">arrivé</Badge>}
                  </div>
                </td>
                <td>
                  <div className="flex justify-end gap-2">
                    {r.status === "confirmée" && (
                      <form action={toggleCheckIn}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className={iconButton} aria-label={r.checkedIn ? `Annuler l'arrivée de ${r.firstName}` : `Marquer ${r.firstName} comme arrivé`} title={r.checkedIn ? "Annuler l'arrivée" : "Marquer arrivé"}>
                          <Icon name={r.checkedIn ? "close" : "check"} size={16} />
                        </button>
                      </form>
                    )}
                    <form action={setRegistrationStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={r.status === "confirmée" ? "annulée" : "confirmée"} />
                      <button className={iconButton} aria-label={r.status === "confirmée" ? `Annuler l'inscription de ${r.firstName}` : `Rétablir l'inscription de ${r.firstName}`} title={r.status === "confirmée" ? "Annuler l'inscription" : "Rétablir"}>
                        <Icon name={r.status === "confirmée" ? "trash" : "plus"} size={16} />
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
