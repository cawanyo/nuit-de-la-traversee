"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { cancelOwnPreorder, placePreorder, type FormState } from "@/app/actions";
import { COURSES, COURSE_LABEL, COURSE_PLURAL, MAX_FORMULAS, MAX_PER_LINE, formulaChoices, type CartInput } from "@/lib/menu";
import type { Course, Dish, Formula, Preorder } from "@/lib/types";
import { Icon } from "../Icon";
import { Field, Honeypot, SubmitButton } from "./Field";

const euro = (cents: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100).replace(",00", "");

type Picked = { key: number; formulaId: string; choices: Partial<Record<Course, string>> };

/** The order being edited, as a cart. Items no longer on the menu are left out and reported. */
function fromOrder(order: Preorder, menu: Dish[], formulas: Formula[], aLaCarte: boolean) {
  const qty: Record<string, number> = {};
  const picked: Picked[] = [];
  let dropped = false;
  for (const l of order.lines) {
    if (l.kind === "dish") {
      if (aLaCarte && menu.some((d) => d.id === l.dishId)) qty[l.dishId] = (qty[l.dishId] ?? 0) + l.quantity;
      else dropped = true;
    } else {
      const f = formulas.find((x) => x.id === l.formulaId);
      const choices = Object.fromEntries(l.choices.map((c) => [c.course, c.dishId])) as Partial<Record<Course, string>>;
      if (f && f.courses.every((c) => formulaChoices(f, c, menu).some((d) => d.id === choices[c]))) picked.push({ key: picked.length + 1, formulaId: f.id, choices });
      else dropped = true;
    }
  }
  return { qty, picked, dropped };
}

export function PreorderForm({
  menu,
  formulas,
  open,
  aLaCarte,
  pickupNote,
  order,
}: {
  menu: Dish[];
  formulas: Formula[];
  open: boolean;
  /** Dishes can also be ordered one by one; otherwise only the set menus are offered. */
  aLaCarte: boolean;
  pickupNote: string;
  /** Set when the guest edits an existing order. */
  order?: Preorder;
}) {
  const [start] = useState(() => (order ? fromOrder(order, menu, formulas, aLaCarte) : { qty: {}, picked: [], dropped: false }));
  const [state, action] = useActionState<FormState, FormData>(placePreorder, {});
  const [cancelState, cancelAction, cancelling] = useActionState<FormState, FormData>(cancelOwnPreorder, {});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [qty, setQty] = useState<Record<string, number>>(start.qty);
  const [picked, setPicked] = useState<Picked[]>(start.picked);
  const [draft, setDraft] = useState<Record<string, Partial<Record<Course, string>>>>({});
  const [draftError, setDraftError] = useState<string | null>(null);
  const [panelInView, setPanelInView] = useState(false);
  const nextKey = useRef(start.picked.length + 1);
  const doneRef = useRef<HTMLDivElement>(null);
  const v = state.values ?? (order ? { name: order.name, email: order.email, note: order.note ?? "" } : {});
  const e = state.errors ?? {};

  useEffect(() => {
    if (state.ok || cancelState.ok) {
      doneRef.current?.focus();
      doneRef.current?.scrollIntoView({ block: "start" });
    }
  }, [state.ok, cancelState.ok]);

  // The mobile order bar hides once the order panel itself is on screen.
  useEffect(() => {
    const el = document.getElementById("commande");
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setPanelInView(entry.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const dishLines = menu.filter((d) => (qty[d.id] ?? 0) > 0);
  const total = useMemo(
    () =>
      dishLines.reduce((n, d) => n + d.priceCents * qty[d.id], 0) +
      picked.reduce((n, p) => n + (formulas.find((f) => f.id === p.formulaId)?.priceCents ?? 0), 0),
    [dishLines, qty, picked, formulas],
  );
  const empty = dishLines.length === 0 && picked.length === 0;
  const cart: CartInput = { dishes: qty, formulas: picked.map(({ formulaId, choices }) => ({ formulaId, choices })) };

  const step = (id: string, by: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(MAX_PER_LINE, (q[id] ?? 0) + by)) }));

  function addFormula(f: Formula) {
    const choices = draft[f.id] ?? {};
    const missing = f.courses.find((c) => !choices[c]);
    if (missing) {
      setDraftError(`${f.id}:${missing}`);
      document.getElementById(`fm-${f.id}-${missing}`)?.focus();
      return;
    }
    if (picked.length >= MAX_FORMULAS) return;
    setDraftError(null);
    setPicked((p) => [...p, { key: nextKey.current++, formulaId: f.id, choices }]);
    setDraft((d) => ({ ...d, [f.id]: {} }));
  }

  if (cancelState.ok) {
    return (
      <div ref={doneRef} tabIndex={-1} className="wrap grid scroll-mt-28 gap-6 py-[clamp(4rem,10vh,6rem)] outline-none" role="status">
        <h2 className="display text-title text-cream">Commande supprimée.</h2>
        <p className="max-w-xl text-sand">
          La pré-commande n° <span className="num text-champagne">{cancelState.values?.ref}</span> est supprimée : vous
          n&apos;avez rien à régler. Une confirmation part par email.
        </p>
        <Link href="/village" className="btn btn-primary w-fit">
          Passer une nouvelle commande
        </Link>
      </div>
    );
  }

  if (state.ok && v.pdf) {
    return (
      <div ref={doneRef} tabIndex={-1} className="wrap grid scroll-mt-28 gap-6 py-[clamp(4rem,10vh,6rem)] outline-none" role="status">
        <div className="grid gap-2">
          <h2 className="display text-title text-cream">{v.changed ? <>C&apos;est modifié, {v.name}.</> : <>C&apos;est commandé, {v.name}.</>}</h2>
          <p className="max-w-xl text-sand">
            Pré-commande n° <span className="num text-champagne">{v.ref}</span>, {v.total} à régler sur place. Votre reçu part
            aussi à <span className="text-cream">{state.message}</span>.
          </p>
          <p className="max-w-xl text-sm text-muted">
            Gardez ce numéro : il suffit pour{" "}
            <Link href="/village/commande" className="link">
              modifier ou supprimer votre commande
            </Link>
            .
          </p>
        </div>
        <object data={v.pdf} type="application/pdf" aria-label={`Reçu de la pré-commande ${v.ref}`} className="aspect-[1/1.414] w-full max-w-md rounded-[2px] border border-line bg-ink-2">
          <a href={v.pdf} target="_blank" rel="noopener" className="btn btn-primary m-6">
            Ouvrir mon reçu
          </a>
        </object>
        <div className="flex flex-wrap gap-3">
          <a href={v.pdf} download={`precommande-${v.ref}.pdf`} className="btn btn-primary">
            Télécharger le reçu
          </a>
        </div>
      </div>
    );
  }

  const orderable = formulas.filter((f) => f.courses.every((c) => formulaChoices(f, c, menu).length > 0));

  return (
    <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-12 py-[clamp(4rem,10vh,6rem)] lg:grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)] lg:gap-16">
      <div className="grid min-w-0 content-start gap-16">
        {orderable.length > 0 && (
          <section aria-labelledby="t-formules" className="grid gap-6">
            <h2 id="t-formules" className="display text-title text-cream">
              Les formules
            </h2>
            <div className="grid gap-4">
              {orderable.map((f) => (
                <article key={f.id} className="panel grid gap-5 p-6" aria-labelledby={`fm-${f.id}`}>
                  <div className="flex items-baseline justify-between gap-6">
                    <div>
                      <h3 id={`fm-${f.id}`} className="display text-3xl text-cream">
                        {f.name}
                      </h3>
                      {f.description && <p className="mt-1 text-sand">{f.description}</p>}
                    </div>
                    <span className="display num shrink-0 text-3xl text-champagne">{euro(f.priceCents)}</span>
                  </div>
                  {open && (
                    <div className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
                      {f.courses.map((c) => {
                        const id = `fm-${f.id}-${c}`;
                        const err = draftError === `${f.id}:${c}`;
                        return (
                          <div key={c} className="field">
                            <label htmlFor={id}>{COURSE_LABEL[c]}</label>
                            <select
                              id={id}
                              className="input"
                              value={draft[f.id]?.[c] ?? ""}
                              aria-invalid={err || undefined}
                              aria-describedby={err ? `${id}-err` : undefined}
                              onChange={(ev) => {
                                setDraftError(null);
                                setDraft((d) => ({ ...d, [f.id]: { ...d[f.id], [c]: ev.target.value } }));
                              }}
                            >
                              <option value="">Choisir…</option>
                              {formulaChoices(f, c, menu).map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                            {err && (
                              <p id={`${id}-err`} className="field-error" role="alert">
                                Choisissez {COURSE_LABEL[c].toLowerCase()}.
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {open && (
                    <button type="button" onClick={() => addFormula(f)} className="btn btn-ghost w-fit">
                      <Icon name="plus" size={16} /> Ajouter cette formule
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {aLaCarte && (
        <section aria-labelledby="t-carte" className="grid gap-10">
          <h2 id="t-carte" className="display text-title text-cream">
            À la carte
          </h2>
          {COURSES.map((course) => {
            const dishes = menu.filter((d) => d.course === course);
            if (dishes.length === 0) return null;
            return (
              <div key={course} className="grid gap-2">
                <h3 className="caps text-champagne">{COURSE_PLURAL[course]}</h3>
                <ul className="border-t border-line">
                  {dishes.map((d) => {
                    const n = qty[d.id] ?? 0;
                    return (
                      <li key={d.id} className="flex items-center gap-3 border-b border-line py-4 sm:gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-cream">{d.name}</p>
                          {d.description && <p className="text-sm text-muted">{d.description}</p>}
                        </div>
                        <span className="num shrink-0 text-champagne">{euro(d.priceCents)}</span>
                        {open && (
                          <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`Quantité : ${d.name}`}>
                            <button type="button" onClick={() => step(d.id, -1)} disabled={n === 0} className="grid size-10 place-items-center rounded-full border border-line text-cream transition-colors hover:border-champagne disabled:opacity-30" aria-label={`${d.name} : un de moins`}>
                              <Icon name="minus" size={14} />
                            </button>
                            <span className="num w-7 text-center text-cream" aria-live="polite">
                              {n}
                            </span>
                            <button type="button" onClick={() => step(d.id, 1)} disabled={n >= MAX_PER_LINE} className="grid size-10 place-items-center rounded-full border border-line text-cream transition-colors hover:border-champagne disabled:opacity-30" aria-label={`${d.name} : un de plus`}>
                              <Icon name="plus" size={14} />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
        )}
        {!aLaCarte && orderable.length === 0 && (
          <p className="text-sand">Les formules seront bientôt annoncées.</p>
        )}
      </div>

      <aside id="commande" aria-labelledby="t-commande" className="scroll-mt-28 lg:sticky lg:top-28 lg:self-start">
        {open ? (
          <form action={action} noValidate className="panel grid gap-6 p-6">
            <Honeypot />
            <input type="hidden" name="cart" value={JSON.stringify(cart)} />
            {order && <input type="hidden" name="token" value={order.token} />}
            <h2 id="t-commande" className="display text-3xl text-cream">
              {order ? (
                <>
                  Commande <span className="num text-champagne">n° {order.id.toUpperCase()}</span>
                </>
              ) : (
                "Ma pré-commande"
              )}
            </h2>
            {start.dropped && (
              <p role="status" className="border border-terracotta/40 bg-terracotta/5 p-4 text-sm text-cream">
                Certains éléments de votre commande ne sont plus proposés et ont été retirés.
              </p>
            )}
            {empty ? (
              <p className="text-sand">{aLaCarte ? "Ajoutez une formule ou des plats à la carte." : "Choisissez vos plats dans une formule, puis ajoutez-la."}</p>
            ) : (
              <ul className="border-t border-line">
                {picked.map((p) => {
                  const f = formulas.find((x) => x.id === p.formulaId)!;
                  return (
                    <li key={p.key} className="flex items-start gap-3 border-b border-line py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-cream">{f.name}</p>
                        <p className="text-sm text-muted">{f.courses.map((c) => menu.find((d) => d.id === p.choices[c])?.name).join(" · ")}</p>
                      </div>
                      <span className="num text-champagne">{euro(f.priceCents)}</span>
                      <button type="button" onClick={() => setPicked((all) => all.filter((x) => x.key !== p.key))} className="grid size-8 shrink-0 place-items-center text-muted hover:text-cream" aria-label={`Retirer la formule ${f.name}`}>
                        <Icon name="close" size={14} />
                      </button>
                    </li>
                  );
                })}
                {dishLines.map((d) => (
                  <li key={d.id} className="flex items-start gap-3 border-b border-line py-3">
                    <p className="min-w-0 flex-1 text-cream">
                      {qty[d.id]} × {d.name}
                    </p>
                    <span className="num text-champagne">{euro(d.priceCents * qty[d.id])}</span>
                    <button type="button" onClick={() => setQty((q) => ({ ...q, [d.id]: 0 }))} className="grid size-8 shrink-0 place-items-center text-muted hover:text-cream" aria-label={`Retirer ${d.name}`}>
                      <Icon name="close" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="flex items-baseline justify-between gap-4">
              <span className="caps text-sand">Total à régler sur place</span>
              <span className="display num text-3xl text-cream">{euro(total)}</span>
            </p>
            {state.message && !state.ok && (
              <p role="alert" className="border border-danger/40 bg-danger/5 p-4 text-sm text-cream">
                {state.message}
              </p>
            )}
            <Field name="name" label="Nom" required autoComplete="name" defaultValue={v.name} error={e.name} />
            <Field name="email" type="email" label="Email" required autoComplete="email" inputMode="email" defaultValue={v.email} error={e.email} hint="Votre reçu arrive ici." />
            <Field name="note" label="Allergie ou précision" multiline defaultValue={v.note} error={e.note} />
            {pickupNote && <p className="text-sm text-muted">{pickupNote}</p>}
            {empty ? (
              <button type="button" disabled className="btn btn-primary opacity-50">
                {order ? "Enregistrer les modifications" : "Valider ma pré-commande"}
              </button>
            ) : (
              <SubmitButton pendingLabel="Envoi en cours">{order ? "Enregistrer les modifications" : "Valider ma pré-commande"}</SubmitButton>
            )}
          </form>
        ) : (
          <div className="panel grid gap-3 p-6">
            <h2 id="t-commande" className="display text-3xl text-cream">
              Pré-commandes fermées
            </h2>
            <p className="text-sand">Le menu reste servi sur place pendant la soirée.</p>
          </div>
        )}
        {order && (
          <form action={cancelAction} className="mt-4 grid gap-3 border border-line p-6">
            <input type="hidden" name="token" value={order.token} />
            {cancelState.message && (
              <p role="alert" className="text-sm text-cream">
                {cancelState.message}
              </p>
            )}
            {confirmDelete ? (
              <>
                <p className="text-sand">Supprimer la commande n° {order.id.toUpperCase()} ? Elle ne pourra pas être rétablie.</p>
                <div className="flex flex-wrap gap-3">
                  <button disabled={cancelling} className="btn btn-primary !bg-danger !text-ink">
                    {cancelling ? "Suppression…" : "Oui, supprimer"}
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-ghost">
                    Garder ma commande
                  </button>
                </div>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-ghost w-fit !text-danger">
                <Icon name="trash" size={16} /> Supprimer ma commande
              </button>
            )}
          </form>
        )}
      </aside>

      {open && !empty && !panelInView && (
        <a
          href="#commande"
          className="fixed inset-x-4 bottom-4 z-40 flex min-h-14 items-center justify-between gap-4 rounded-full bg-terracotta px-6 text-ink shadow-[0_12px_32px_rgb(0_0_0/0.45)] lg:hidden"
        >
          <span className="caps">Ma pré-commande</span>
          <span className="num font-medium">{euro(total)}</span>
        </a>
      )}
    </div>
  );
}
