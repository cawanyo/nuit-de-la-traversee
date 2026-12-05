"use client";

import { useActionState } from "react";
import { login } from "../actions";
import { SubmitButton } from "@/components/forms/Field";

export function LoginForm() {
  const [state, action] = useActionState(login, {});
  return (
    <form action={action} className="grid gap-6">
      <div className="field">
        <label htmlFor="password">Mot de passe</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="input"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "pw-err" : undefined}
        />
        {state.error && (
          <p id="pw-err" className="field-error" role="alert">
            {state.error}
          </p>
        )}
      </div>
      <SubmitButton pendingLabel="Connexion">Se connecter</SubmitButton>
    </form>
  );
}
