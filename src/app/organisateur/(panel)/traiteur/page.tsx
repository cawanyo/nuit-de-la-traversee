import { read } from "@/lib/db";
import { formatEuro } from "@/lib/format";
import { CATERER_PHOTO, COURSES, COURSE_LABEL, COURSE_PLURAL, formulaHiddenReason } from "@/lib/menu";
import type { Dish, Formula } from "@/lib/types";
import { AdminHeader } from "@/components/admin";
import { Icon } from "@/components/Icon";
import { PhotoField } from "../PhotoField";
import { deleteDish, deleteFormula, saveCaterer, saveDish, saveFormula } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

const euros = (cents: number) => (cents / 100).toFixed(2).replace(".", ",").replace(",00", "");
const check = "size-5 shrink-0 accent-[var(--color-terracotta)]";

export default async function TraiteurAdmin() {
  const { caterer, menu, formulas } = await read();
  return (
    <>
      <AdminHeader title="Traiteur et menu" sub="Tout ce qui est enregistré ici s'affiche aussitôt sur la page Village des Saveurs." />

      <section aria-labelledby="t-traiteur" className="panel p-6">
        <h2 id="t-traiteur" className="display mb-6 text-3xl text-cream">
          Le traiteur
        </h2>
        <form action={saveCaterer} className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <PhotoField key={caterer.image || "default"} current={caterer.image} fallback={CATERER_PHOTO} fallbackNote="Photo par défaut" />
          <div className="grid content-start gap-5">
            <div className="field">
              <label htmlFor="c-name">Nom</label>
              <input id="c-name" name="name" required defaultValue={caterer.name} className="input" />
            </div>
            <div className="field">
              <label htmlFor="c-desc">Présentation</label>
              <textarea id="c-desc" name="description" rows={2} defaultValue={caterer.description} className="input" />
            </div>
            <div className="field">
              <label htmlFor="c-pickup">Retrait et paiement</label>
              <textarea id="c-pickup" name="pickupNote" rows={2} defaultValue={caterer.pickupNote} className="input" />
              <p className="text-sm text-muted">Affiché au-dessus du formulaire, sur le reçu et dans l&apos;email.</p>
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-cream">
              <input type="checkbox" name="preorderOpen" defaultChecked={caterer.preorderOpen} className={check} />
              Pré-commandes ouvertes
            </label>
            <label className="flex cursor-pointer items-start gap-3 text-cream">
              <input type="checkbox" name="aLaCarte" defaultChecked={caterer.aLaCarte} className={`${check} mt-0.5`} />
              <span>
                Proposer aussi le menu à la carte
                <span className="block text-sm text-muted">Décoché, le site ne propose que les formules : les plats servent seulement aux choix dans les formules.</span>
              </span>
            </label>
            <button className="btn btn-primary w-fit">Enregistrer le traiteur</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="t-plats" className="mt-14">
        <h2 id="t-plats" className="display text-3xl text-cream">
          Les plats
        </h2>
        <p className="mb-6 mt-2 text-sand">Un plat décoché « disponible » disparaît du site et des formules.</p>
        {COURSES.map((course) => {
          const dishes = menu.filter((d) => d.course === course);
          return (
            <div key={course} className="mb-10">
              <h3 className="caps mb-3 text-champagne">{COURSE_PLURAL[course]}</h3>
              <div className="grid gap-4">
                {dishes.map((d) => (
                  <div key={d.id} className="panel p-6">
                    <DishForm dish={d} />
                  </div>
                ))}
                {dishes.length === 0 && <p className="text-sm text-muted">Aucun plat dans cette catégorie.</p>}
              </div>
            </div>
          );
        })}
        <details className="group panel">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-6 text-champagne [&::-webkit-details-marker]:hidden">
            <Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /> Ajouter un plat
          </summary>
          <div className="border-t border-line p-6">
            <DishForm />
          </div>
        </details>
      </section>

      <section aria-labelledby="t-formules" className="mt-14 border-t border-line pt-12">
        <h2 id="t-formules" className="display text-3xl text-cream">
          Les formules
        </h2>
        <p className="mb-6 mt-2 text-sand">
          Cochez les parties du repas comprises. Le client choisit un plat par partie, parmi les plats cochés dans cette
          partie ; si aucun plat n&apos;y est coché, tous ses plats disponibles sont proposés.
        </p>
        <div className="grid gap-4">
          {formulas.map((f) => (
            <div key={f.id} className="panel p-6">
              <FormulaForm formula={f} menu={menu} />
            </div>
          ))}
          <details className="group panel">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-6 text-champagne [&::-webkit-details-marker]:hidden">
              <Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /> Ajouter une formule
            </summary>
            <div className="border-t border-line p-6">
              <FormulaForm menu={menu} />
            </div>
          </details>
        </div>
      </section>
    </>
  );
}

function DishForm({ dish }: { dish?: Dish }) {
  const k = dish?.id ?? "new-dish";
  return (
    <form action={saveDish}>
      <input type="hidden" name="id" value={dish?.id ?? ""} />
      <div className="grid content-start gap-5">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1.6fr)_10rem_8rem]">
          <div className="field">
            <label htmlFor={`n-${k}`}>Nom du plat</label>
            <input id={`n-${k}`} name="name" required defaultValue={dish?.name} className="input" />
          </div>
          <div className="field">
            <label htmlFor={`c-${k}`}>Partie</label>
            <select id={`c-${k}`} name="course" defaultValue={dish?.course ?? "plat"} className="input">
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {COURSE_LABEL[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`p-${k}`}>Prix (€)</label>
            <input id={`p-${k}`} name="price" required inputMode="decimal" defaultValue={dish ? euros(dish.priceCents) : ""} className="input" />
          </div>
        </div>
        <div className="field">
          <label htmlFor={`d-${k}`}>Description</label>
          <input id={`d-${k}`} name="description" defaultValue={dish?.description} className="input" />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex cursor-pointer items-center gap-3 text-cream">
            <input type="checkbox" name="available" defaultChecked={dish?.available ?? true} className={check} />
            Disponible
          </label>
          <button className="btn btn-primary">{dish ? "Enregistrer" : "Ajouter le plat"}</button>
          {dish && (
            <button formAction={deleteDish} formNoValidate className="btn btn-ghost !text-danger">
              Supprimer
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function FormulaForm({ formula, menu }: { formula?: Formula; menu: Dish[] }) {
  const k = formula?.id ?? "new-formula";
  const hidden = formula ? formulaHiddenReason(formula, menu) : null;
  return (
    <form action={saveFormula} className="grid gap-5">
      {hidden && (
        <p role="status" className="border border-terracotta/50 bg-terracotta/10 p-4 text-sm text-cream">
          {hidden}
        </p>
      )}
      <input type="hidden" name="id" value={formula?.id ?? ""} />
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_8rem]">
        <div className="field">
          <label htmlFor={`fn-${k}`}>Nom de la formule</label>
          <input id={`fn-${k}`} name="name" required defaultValue={formula?.name} className="input" />
        </div>
        <div className="field">
          <label htmlFor={`fp-${k}`}>Prix (€)</label>
          <input id={`fp-${k}`} name="price" required inputMode="decimal" defaultValue={formula ? euros(formula.priceCents) : ""} className="input" />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`fd-${k}`}>Description</label>
        <input id={`fd-${k}`} name="description" defaultValue={formula?.description} className="input" />
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <legend className="caps mb-3 text-[0.68rem] text-sand">Composition</legend>
        {COURSES.map((c) => (
          <div key={c} className="grid content-start gap-2 border border-line p-4">
            <label className="flex cursor-pointer items-center gap-3 text-cream">
              <input type="checkbox" name="courses" value={c} defaultChecked={formula?.courses.includes(c) ?? false} className={check} />
              {COURSE_LABEL[c]}
            </label>
            <div className="grid gap-1.5 pl-8">
              {menu
                .filter((d) => d.course === c)
                .map((d) => (
                  <label key={d.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-sand">
                    <input type="checkbox" name="dishIds" value={d.id} defaultChecked={formula?.dishIds.includes(d.id) ?? false} className="size-4 shrink-0 accent-[var(--color-terracotta)]" />
                    <span className={d.available ? "" : "line-through opacity-60"}>{d.name}</span>
                  </label>
                ))}
            </div>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex cursor-pointer items-center gap-3 text-cream">
          <input type="checkbox" name="available" defaultChecked={formula?.available ?? true} className={check} />
          Disponible
        </label>
        <button className="btn btn-primary">{formula ? "Enregistrer la formule" : "Ajouter la formule"}</button>
        {formula && (
          <>
            <button formAction={deleteFormula} formNoValidate className="btn btn-ghost !text-danger">
              Supprimer
            </button>
            <span className="text-sm text-muted">Prix affiché : {formatEuro(formula.priceCents)}</span>
          </>
        )}
      </div>
    </form>
  );
}
