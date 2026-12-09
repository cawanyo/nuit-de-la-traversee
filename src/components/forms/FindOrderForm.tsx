"use client";

import { useActionState } from "react";
import { findPreorder, type FormState } from "@/app/actions";
import { Field, SubmitButton } from "./Field";

export function FindOrderForm() {
  const [state, action] = useActionState<FormState, FormData>(findPreorder, {});
  return (
    <form action={action} noValidate className="panel grid max-w-md gap-6 p-6">
      <Field
        name="number"
        label="Numéro de commande"
        required
        autoComplete="off"
        placeholder="AC15B857"
        defaultValue={state.values?.number}
        error={state.errors?.number}
        hint="8 caractères, sur votre reçu et dans l'email de confirmation."
      />
      <SubmitButton pendingLabel="Recherche">Retrouver ma commande</SubmitButton>
    </form>
  );
}
