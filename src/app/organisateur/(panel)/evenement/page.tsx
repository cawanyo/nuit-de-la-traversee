import { read } from "@/lib/db";
import { AdminHeader } from "@/components/admin";
import { RepeatRows } from "../RepeatRows";
import { resetData, saveEvent, saveFaq } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

function F({ name, label, value, type = "text", span, hint }: { name: string; label: string; value: string | number; type?: string; span?: boolean; hint?: string }) {
  return (
    <div className={`field ${span ? "md:col-span-2" : ""}`}>
      <label htmlFor={`e-${name}`}>{label}</label>
      <input id={`e-${name}`} name={name} type={type} defaultValue={value} step={type === "number" ? "any" : undefined} className="input" />
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

function T({ name, label, value, hint }: { name: string; label: string; value: string; hint?: string }) {
  return (
    <div className="field md:col-span-2">
      <label htmlFor={`e-${name}`}>{label}</label>
      <textarea id={`e-${name}`} name={name} rows={2} defaultValue={value} className="input" />
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

export default async function EvenementAdmin() {
  const { event, faq, registrations, preorders, ticketOrders } = await read();
  return (
    <>
      <AdminHeader title="Événement et FAQ" sub="Ces informations alimentent l'accueil, les infos pratiques, les emails de confirmation et l'agenda." />

      <form action={saveEvent} className="grid gap-12">
        <Group title="La soirée">
          <F name="name" label="Nom" value={event.name} />
          <F name="subtitle" label="Sous-titre" value={event.subtitle} />
          <F name="date" label="Date" type="date" value={event.date} />
          <F name="capacity" label="Capacité de la salle" type="number" value={event.capacity} />
          <F name="doorsOpen" label="Ouverture des portes" type="time" value={event.doorsOpen} />
          <F name="start" label="Début de la louange" type="time" value={event.start} />
          <F name="end" label="Fin" type="time" value={event.end} hint="Heure du lendemain matin si besoin." />
        </Group>
        <Group title="Lieu et accès">
          <F name="venueName" label="Nom du lieu" value={event.venueName} />
          <F name="city" label="Ville" value={event.city} />
          <F name="street" label="Adresse" value={event.street} span />
          <T name="access" label="Accès" value={event.access} />
          <T name="transport" label="Transports, une ligne par moyen" value={event.transport.join("\n")} />
          <T name="parking" label="Stationnement" value={event.parking} />
        </Group>
        <Group title="Contacts">
          <F name="contactEmail" label="Email de contact" type="email" value={event.contactEmail} hint="Affiché sur la page Contact pour vous écrire." />
          <F name="contactPhone" label="Téléphone" value={event.contactPhone} />
        </Group>
        <button className="btn btn-primary w-fit">Enregistrer les informations</button>
      </form>

      <section className="mt-16 border-t border-line pt-12" aria-labelledby="faq-t">
        <h2 id="faq-t" className="display text-3xl text-cream">
          Questions fréquentes
        </h2>
        <p className="mb-6 mt-2 text-sand">Affichées dans cet ordre sur la page Contact.</p>
        <form action={saveFaq} className="grid gap-6">
          <RepeatRows
            addLabel="Ajouter une question"
            rows={faq.map((f) => ({ id: f.id, question: f.question, answer: f.answer }))}
            fields={[
              { name: "question", label: "Question", width: "1fr" },
              { name: "answer", label: "Réponse", type: "textarea", width: "1.6fr" },
            ]}
          />
          <button className="btn btn-primary w-fit">Enregistrer les questions</button>
        </form>
      </section>

      <section className="mt-16 border-t border-line pt-12" aria-labelledby="reset-t">
        <h2 id="reset-t" className="display text-3xl text-cream">
          Remise à zéro
        </h2>
        <p className="mb-6 mt-2 max-w-2xl text-sand">
          Avant l&apos;ouverture : efface les inscriptions, pré-commandes ou tickets de test. Le menu, les lots, le programme et les
          réglages restent. Irréversible : exportez d&apos;abord en CSV si besoin.
        </p>
        <form action={resetData} className="grid max-w-xl gap-5">
          {[
            { name: "registrations", label: "Inscriptions", n: registrations.length },
            { name: "preorders", label: "Pré-commandes", n: preorders.length },
            { name: "ticketOrders", label: "Tickets de tombola", n: ticketOrders.length },
          ].map((l) => (
            <label key={l.name} className="flex items-center gap-3 text-cream">
              <input type="checkbox" name={l.name} defaultChecked className="size-5 accent-[var(--color-terracotta)]" />
              {l.label} <span className="num text-muted">({l.n})</span>
            </label>
          ))}
          <div className="field">
            <label htmlFor="reset-confirm">Tapez VIDER pour confirmer</label>
            <input id="reset-confirm" name="confirm" autoComplete="off" required className="input" />
          </div>
          <button className="btn btn-primary w-fit">Vider les listes cochées</button>
        </form>
      </section>
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <legend className="display float-left mb-4 text-2xl text-cream lg:mb-0">{title}</legend>
      <div className="grid gap-5 md:grid-cols-2 lg:col-start-2">{children}</div>
    </fieldset>
  );
}
