"use client";

import { useActionState, useState } from "react";
import { buyTickets, type FormState } from "@/app/actions";
import { Icon } from "../Icon";
import { Field, SubmitButton } from "./Field";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const fmt = (cents: number) => euro.format(cents / 100).replace(/,00\s/, " ");

export function TicketForm({ priceCents, max, demo }: { priceCents: number; max: number; demo: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(buyTickets, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};
  const [qty, setQty] = useState(Number(v.quantity) || 5);
  const clamp = (n: number) => Math.min(max, Math.max(1, n));

  return (
    <form action={action} noValidate className="grid gap-7">
      {state.message && (
        <p role="alert" className="border border-danger/40 bg-danger/5 p-4 text-sm text-cream">
          {state.message}
        </p>
      )}

      <fieldset className="grid gap-4">
        <legend className="caps mb-4 text-sand">Nombre de tickets</legend>
        <div className="flex items-center justify-between gap-4 border border-line bg-ink-1 p-2">
          <button type="button" onClick={() => setQty((q) => clamp(q - 1))} disabled={qty <= 1} className="grid size-12 place-items-center text-champagne transition-colors hover:bg-ink-3 disabled:opacity-30" aria-label="Retirer un ticket">
            <Icon name="minus" />
          </button>
          <output htmlFor="quantity" aria-live="polite" className="display num text-5xl text-cream">
            {qty}
          </output>
          <button type="button" onClick={() => setQty((q) => clamp(q + 1))} disabled={qty >= max} className="grid size-12 place-items-center text-champagne transition-colors hover:bg-ink-3 disabled:opacity-30" aria-label="Ajouter un ticket">
            <Icon name="plus" />
          </button>
        </div>
        <input type="hidden" id="quantity" name="quantity" value={qty} />
        <div className="grid grid-cols-4 gap-2">
          {[1, 3, 5, 10].filter((n) => n <= max).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQty(n)}
              aria-pressed={qty === n}
              className={`min-h-11 border text-sm transition-colors ${qty === n ? "border-champagne bg-champagne/10 text-champagne" : "border-line text-sand hover:border-line-strong"}`}
            >
              {n}
            </button>
          ))}
        </div>
        {e.quantity && <p className="field-error" role="alert">{e.quantity}</p>}
      </fieldset>

      <Field name="name" label="Nom complet" required autoComplete="name" defaultValue={v.name} error={e.name} />
      <Field name="email" type="email" label="Email" required autoComplete="email" inputMode="email" defaultValue={v.email} error={e.email} hint="Vos numéros de tickets arrivent ici après le paiement." />

      <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
        <div>
          <p className="caps text-muted">Total</p>
          <p className="display num text-4xl text-cream">{fmt(qty * priceCents)}</p>
        </div>
        <p className="text-right text-sm text-muted">
          {qty} × {fmt(priceCents)}
        </p>
      </div>
      <SubmitButton pendingLabel="Redirection vers le paiement">Payer {fmt(qty * priceCents)}</SubmitButton>
      <p className="text-sm text-muted">
        {demo
          ? "Mode démonstration : le paiement est simulé tant que le prestataire n'est pas branché."
          : "Paiement sécurisé par carte bancaire via Stripe. Aucune donnée bancaire ne transite par ce site."}
      </p>
    </form>
  );
}
