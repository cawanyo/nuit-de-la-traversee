"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { iconButton } from "@/components/admin";

type FieldDef = {
  name: string;
  label: string;
  width?: string;
  type?: "text" | "time" | "textarea" | "check" | "select";
  /** For a select: value and label of each choice. */
  options?: [string, string][];
};

type Row = Record<string, string | boolean | undefined> & { id: string };

/**
 * Editable list for a form: rows can be added, removed and reordered,
 * and are submitted as parallel arrays (id[], title[], ...). Checkboxes submit their row index.
 */
export function RepeatRows({ rows: initial, fields, addLabel }: { rows: Row[]; fields: FieldDef[]; addLabel: string }) {
  const [rows, setRows] = useState<(Row & { key: string })[]>(() => initial.map((r) => ({ ...r, key: r.id })));
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const columns = fields.map((f) => f.width ?? "1fr").join(" ");

  return (
    <div className="grid gap-3">
      {rows.map((r, i) => (
        <fieldset key={r.key} className="panel grid gap-3 p-4 md:items-start" style={{ gridTemplateColumns: "auto" }}>
          <legend className="sr-only">Ligne {i + 1}</legend>
          <input type="hidden" name="id" value={r.id} />
          <div className="grid gap-3 md:[grid-template-columns:var(--cols)_auto]" style={{ "--cols": columns } as React.CSSProperties}>
            {fields.map((f) => {
              const id = `${f.name}-${r.key}`;
              const val = r[f.name];
              if (f.type === "check")
                return (
                  <label key={f.name} htmlFor={id} className="flex min-h-11 items-center gap-2 text-sm text-sand md:mt-6">
                    <input id={id} type="checkbox" name={f.name} value={i} defaultChecked={Boolean(val)} className="size-4 accent-[var(--color-terracotta)]" />
                    {f.label}
                  </label>
                );
              return (
                <div key={f.name} className="field">
                  <label htmlFor={id} className="!text-[0.62rem]">
                    {f.label}
                  </label>
                  {f.type === "select" ? (
                    <select id={id} name={f.name} defaultValue={String(val ?? f.options?.[0]?.[0] ?? "")} className="input">
                      {f.options?.map(([v, l]) => (
                        <option key={v} value={v}>
                          {l}
                        </option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea id={id} name={f.name} defaultValue={String(val ?? "")} rows={2} className="input !min-h-0" />
                  ) : (
                    <input id={id} name={f.name} type={f.type ?? "text"} defaultValue={String(val ?? "")} className="input" />
                  )}
                </div>
              );
            })}
            <div className="flex gap-1.5 md:mt-6">
              <button type="button" className={iconButton} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Monter la ligne ${i + 1}`}>
                <Icon name="arrow" size={14} className="-rotate-90" />
              </button>
              <button type="button" className={iconButton} onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label={`Descendre la ligne ${i + 1}`}>
                <Icon name="arrow" size={14} className="rotate-90" />
              </button>
              <button type="button" className={iconButton} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`Supprimer la ligne ${i + 1}`}>
                <Icon name="trash" size={14} />
              </button>
            </div>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="flex min-h-12 items-center justify-center gap-2 border border-dashed border-line-strong text-sand transition-colors hover:border-champagne hover:text-champagne"
        onClick={() => setRows((rs) => [...rs, { id: "", key: `new-${Date.now()}` }])}
      >
        <Icon name="plus" size={16} /> {addLabel}
      </button>
    </div>
  );
}
