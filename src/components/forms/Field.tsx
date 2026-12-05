"use client";

import { useFormStatus } from "react-dom";
import { Icon } from "../Icon";

type FieldProps = {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  defaultValue?: string;
  required?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  multiline?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
};

export function Field({ name, label, error, hint, multiline, ...rest }: FieldProps) {
  const id = `f-${name}`;
  const describedBy = [error && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name,
    className: "input",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    defaultValue: rest.defaultValue,
    required: rest.required,
    placeholder: rest.placeholder,
  };
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {!rest.required && <span className="ml-2 normal-case tracking-normal text-muted">facultatif</span>}
      </label>
      {multiline ? (
        <textarea {...common} rows={4} className="input resize-y" />
      ) : (
        <input {...common} type={rest.type ?? "text"} autoComplete={rest.autoComplete} inputMode={rest.inputMode} min={rest.min} max={rest.max} />
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary w-full sm:w-fit" disabled={pending} aria-live="polite">
      {pending ? (
        <>
          <span className="size-3.5 animate-spin rounded-full border border-ink/40 border-t-ink" aria-hidden />
          {pendingLabel}
        </>
      ) : (
        <>
          {children} <Icon name="arrow" size={16} />
        </>
      )}
    </button>
  );
}

/** Hidden field bots fill in and people never see. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Site web
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
