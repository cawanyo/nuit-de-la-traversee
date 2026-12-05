"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { register, type FormState } from "@/app/actions";
import { Field, Honeypot, SubmitButton } from "./Field";

export function RegistrationForm() {
  const [state, action] = useActionState<FormState, FormData>(register, {});
  const doneRef = useRef<HTMLDivElement>(null);
  const v = state.values ?? {};
  const e = state.errors ?? {};

  useEffect(() => {
    if (state.ok) doneRef.current?.focus();
  }, [state.ok]);

  if (state.ok && v.pdf) {
    return (
      <div ref={doneRef} tabIndex={-1} className="grid gap-6 outline-none" role="status">
        <div className="grid gap-2">
          <h2 className="display text-4xl text-cream">C&apos;est noté, {v.firstName}.</h2>
          <p className="text-sand">
            Inscription n° <span className="num text-champagne">{v.ref}</span>. Une copie part à{" "}
            <span className="text-cream">{state.message}</span>.
          </p>
        </div>
        <object
          data={v.pdf}
          type="application/pdf"
          aria-label={`PDF de l'inscription ${v.ref}`}
          className="aspect-[1/1.414] w-full max-w-md rounded-[2px] border border-line bg-ink-2"
        >
          <a href={v.pdf} target="_blank" rel="noopener" className="btn btn-primary m-6">
            Ouvrir mon PDF d&apos;inscription
          </a>
        </object>
        <div className="flex flex-wrap gap-3">
          <a href={v.pdf} download={`inscription-${v.ref}.pdf`} className="btn btn-primary">
            Télécharger le PDF
          </a>
          <Link href="/tombola" className="btn btn-ghost">
            Voir les lots de la tombola
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="relative grid gap-6">
      <Honeypot />
      {state.message && (
        <p role="alert" className="border border-danger/40 bg-danger/5 p-4 text-sm text-cream">
          {state.message}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="firstName" label="Prénom" required autoComplete="given-name" defaultValue={v.firstName} error={e.firstName} />
        <Field name="lastName" label="Nom" required autoComplete="family-name" defaultValue={v.lastName} error={e.lastName} />
      </div>
      <Field name="email" type="email" label="Email" required autoComplete="email" inputMode="email" defaultValue={v.email} error={e.email} hint="Une copie de votre PDF d'inscription arrive ici." />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="guests" type="number" label="Nombre de personnes" required min={1} max={10} inputMode="numeric" defaultValue={v.guests ?? "1"} error={e.guests} hint="Vous compris, enfants inclus." />
        <Field name="phone" type="tel" label="Téléphone" autoComplete="tel" inputMode="tel" defaultValue={v.phone} error={e.phone} />
      </div>
      <Field name="church" label="Église ou communauté" defaultValue={v.church} error={e.church} />
      <Field name="note" label="Un mot pour l'équipe" multiline defaultValue={v.note} error={e.note} placeholder="Besoin d'accès, siège réservé, allergie…" />
      <div className="field">
        <label className="!flex cursor-pointer items-start gap-3 !text-[0.95rem] !normal-case !tracking-normal !text-sand">
          <input type="checkbox" name="consent" defaultChecked={v.consent === "on"} className="mt-1 size-5 shrink-0 accent-[var(--color-terracotta)]" aria-invalid={e.consent ? true : undefined} aria-describedby={e.consent ? "consent-err" : undefined} />
          J&apos;accepte que mes informations servent uniquement à l&apos;organisation de cette soirée.
        </label>
        {e.consent && (
          <p id="consent-err" className="field-error" role="alert">
            {e.consent}
          </p>
        )}
      </div>
      <SubmitButton pendingLabel="Envoi en cours">Confirmer mon inscription</SubmitButton>
    </form>
  );
}
