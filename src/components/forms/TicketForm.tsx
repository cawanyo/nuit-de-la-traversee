"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { reserveTickets, type FormState } from "@/app/actions";
import { Icon } from "../Icon";
import { Field, Honeypot, SubmitButton } from "./Field";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const fmt = (cents: number) => euro.format(cents / 100).replace(/,00(?=\s)/, "");

const noop = () => () => {};
let cancelledPayment: boolean | undefined;
/** True when Stripe sent the buyer back without paying (/tombola?paiement=annule); read once, then cleared from the address. */
function backFromCancelledPayment() {
  if (cancelledPayment === undefined) {
    const url = new URL(window.location.href);
    cancelledPayment = url.searchParams.get("paiement") === "annule";
    if (cancelledPayment) {
      url.searchParams.delete("paiement");
      // A null state lets the Next router take the new address as its own.
      window.history.replaceState(null, "", url);
    }
  }
  return cancelledPayment;
}

export function TicketForm({ priceCents, max, paymentNote, online }: { priceCents: number; max: number; paymentNote: string; online: boolean }) {
  const [state, action] = useActionState<FormState, FormData>(reserveTickets, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};
  const [qty, setQty] = useState(() => Math.min(max, Number(v.quantity) || 1));
  const clamp = (n: number) => Math.min(max, Math.max(1, n));
  const doneRef = useRef<HTMLDivElement>(null);

  const cancelled = useSyncExternalStore(noop, backFromCancelledPayment, () => false);
  // Read again on the next visit: the notice belongs to this return from Stripe only.
  useEffect(
    () => () => {
      cancelledPayment = undefined;
    },
    [],
  );

  // Card payment: off to Stripe Checkout.
  useEffect(() => {
    if (state.ok && v.checkout) window.location.assign(v.checkout);
  }, [state.ok, v.checkout]);

  // The browser's back button from Stripe can bring this page back as it was left.
  const [back, setBack] = useState(false);
  useEffect(() => {
    const onShow = (ev: PageTransitionEvent) => ev.persisted && setBack(true);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  useEffect(() => {
    if (state.ok) {
      doneRef.current?.focus();
      doneRef.current?.scrollIntoView({ block: "start" });
    }
  }, [state.ok]);

  if (state.ok && v.checkout) {
    return (
      <div className="grid gap-4" role="status">
        <h3 className="display text-4xl text-cream">{back ? "Paiement non terminé" : "Direction le paiement…"}</h3>
        <p className="text-sand">{back ? "Vos numéros restent gardés une demi-heure." : "Vos numéros vous sont gardés pendant le paiement."}</p>
        <a href={v.checkout} className="btn btn-primary w-fit">
          {back ? "Reprendre le paiement" : "Ouvrir la page de paiement"} <Icon name="arrow" size={16} />
        </a>
      </div>
    );
  }

  if (state.ok && v.pdf) {
    const numbers = v.numbers.split(", ");
    return (
      <div ref={doneRef} tabIndex={-1} className="grid scroll-mt-28 gap-6 outline-none" role="status">
        <h3 className="display text-4xl text-cream">C&apos;est réservé, {v.name}.</h3>
        <p className="text-sand">
          {numbers.length > 1 ? "Vos numéros" : "Votre numéro"} de tombola, à garder jusqu&apos;au tirage :
        </p>
        <ul className="flex flex-wrap gap-2" aria-label="Vos numéros">
          {numbers.map((n) => (
            <li key={n} className="display num grid min-w-16 place-items-center border border-champagne/50 px-3 py-2 text-3xl text-champagne">
              {n}
            </li>
          ))}
        </ul>
        <p className="text-sand">
          Réservation n° <span className="num text-champagne">{v.ref}</span>, {v.total} à régler sur place. Le PDF de vos tickets
          part aussi à <span className="text-cream">{state.message}</span>.
        </p>
        <a href={v.pdf} download={`tombola-${v.ref}.pdf`} className="btn btn-primary w-fit">
          Télécharger mes tickets
        </a>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="grid gap-7">
      <Honeypot />
      {cancelled && !state.message && (
        <p role="status" className="border border-line-strong bg-ink-1 p-4 text-sm text-cream">
          Paiement annulé : rien n&apos;a été débité et vos numéros ont été libérés. Vous pouvez recommencer.
        </p>
      )}
      {state.message && (
        <p role="alert" className="border border-danger/40 bg-danger/5 p-4 text-sm text-cream">
          {state.message}
        </p>
      )}

      <fieldset className="grid gap-4">
        <legend className="caps mb-4 text-sand">Nombre de tickets</legend>
        <div className="flex items-center justify-between gap-4 border border-line bg-ink-1 p-2">
          <button type="button" onClick={() => setQty((q) => clamp(q - 1))} disabled={qty <= 1} className="grid size-12 place-items-center text-champagne transition-colors hover:bg-ink-3 disabled:opacity-30" aria-label="Un ticket de moins">
            <Icon name="minus" />
          </button>
          <output htmlFor="quantity" aria-live="polite" className="display num text-5xl text-cream">
            {qty}
          </output>
          <button type="button" onClick={() => setQty((q) => clamp(q + 1))} disabled={qty >= max} className="grid size-12 place-items-center text-champagne transition-colors hover:bg-ink-3 disabled:opacity-30" aria-label="Un ticket de plus">
            <Icon name="plus" />
          </button>
        </div>
        <input type="hidden" id="quantity" name="quantity" value={qty} />
        <div className="grid grid-cols-4 gap-2">
          {[1, 3, 5, 10]
            .filter((n) => n <= max)
            .map((n) => (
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
        {e.quantity && (
          <p className="field-error" role="alert">
            {e.quantity}
          </p>
        )}
      </fieldset>

      <Field name="name" label="Nom complet" required autoComplete="name" defaultValue={v.name} error={e.name} />
      <Field name="email" type="email" label="Email" required autoComplete="email" inputMode="email" defaultValue={v.email} error={e.email} hint="Le PDF de vos tickets arrive ici." />

      <div className="flex items-end justify-between gap-6 border-t border-line pt-6">
        <div>
          <p className="caps text-muted">{online ? "Total à payer" : "À régler sur place"}</p>
          <p className="display num text-4xl text-cream">{fmt(qty * priceCents)}</p>
        </div>
        <p className="text-right text-sm text-muted">
          {qty} × {fmt(priceCents)}
        </p>
      </div>
      <SubmitButton pendingLabel={online ? "Ouverture du paiement" : "Réservation en cours"}>
        {online ? `Payer ${qty} ticket${qty > 1 ? "s" : ""} par carte` : `Réserver ${qty} ticket${qty > 1 ? "s" : ""}`}
      </SubmitButton>
      <p className="text-sm text-muted">
        {online ? "Paiement sécurisé par carte bancaire, via Stripe." : paymentNote}
      </p>
    </form>
  );
}
