import type { Course, Dish, Formula, PreorderLine } from "./types";

export const COURSES: Course[] = ["entree", "plat", "dessert", "boisson"];
export const COURSE_LABEL: Record<Course, string> = { entree: "Entrée", plat: "Plat", dessert: "Dessert", boisson: "Boisson" };
export const COURSE_PLURAL: Record<Course, string> = { entree: "Entrées", plat: "Plats", dessert: "Desserts", boisson: "Boissons" };

/** The photo shown for the caterer when none was uploaded. */
export const CATERER_PHOTO = "/img/village/traiteur.jpg";

/**
 * Dishes a guest may pick for one course of a formula. Each course is read on its own: dishes
 * ticked in that course limit the choice, and none ticked there means every dish of the course.
 */
export function formulaChoices(f: Formula, course: Course, menu: Dish[]): Dish[] {
  const ofCourse = menu.filter((d) => d.course === course);
  const ticked = ofCourse.filter((d) => f.dishIds.includes(d.id));
  return (ticked.length ? ticked : ofCourse).filter((d) => d.available);
}

/** Why a formula is not shown on the site, or null when it is. */
export function formulaHiddenReason(f: Formula, menu: Dish[]): string | null {
  if (!f.available) return "Non visible sur le site : la formule n'est pas cochée « Disponible ».";
  if (f.courses.length === 0) return "Non visible sur le site : aucune partie du repas n'est cochée.";
  const empty = f.courses.filter((c) => formulaChoices(f, c, menu).length === 0);
  if (empty.length)
    return `Non visible sur le site : aucun plat disponible pour ${empty.map((c) => COURSE_LABEL[c].toLowerCase()).join(", ")}. Ajoutez-en un, rendez-en un disponible, ou décochez cette partie.`;
  return null;
}

/** A formula can be ordered when it is on and every included course has something to pick. */
export const formulaOrderable = (f: Formula, menu: Dish[]) =>
  f.available && f.courses.length > 0 && f.courses.every((c) => formulaChoices(f, c, menu).length > 0);

/** What the browser sends: quantities per dish, and one entry per formula with its picks. */
export type CartInput = {
  dishes: Record<string, number>;
  formulas: { formulaId: string; choices: Partial<Record<Course, string>> }[];
};

export const MAX_PER_LINE = 20;
export const MAX_FORMULAS = 20;

/**
 * Turns a cart into priced order lines from the current menu. Prices and names always come from
 * the menu on the server, never from the browser. Returns an error message when anything is off.
 */
export function priceCart(cart: CartInput, menu: Dish[], formulas: Formula[]): { lines: PreorderLine[]; totalCents: number } | { error: string } {
  const lines: PreorderLine[] = [];
  for (const [dishId, raw] of Object.entries(cart.dishes ?? {})) {
    const quantity = Math.floor(Number(raw));
    if (!quantity) continue;
    const d = menu.find((x) => x.id === dishId);
    if (!d || !d.available) return { error: "Un plat choisi n'est plus disponible. Rechargez la page." };
    if (quantity < 0 || quantity > MAX_PER_LINE) return { error: `${MAX_PER_LINE} exemplaires au plus par plat.` };
    lines.push({ kind: "dish", dishId: d.id, name: d.name, course: d.course, quantity, unitCents: d.priceCents });
  }
  if ((cart.formulas ?? []).length > MAX_FORMULAS) return { error: `${MAX_FORMULAS} formules au plus par commande.` };
  for (const item of cart.formulas ?? []) {
    const f = formulas.find((x) => x.id === item.formulaId);
    if (!f || !formulaOrderable(f, menu)) return { error: "Une formule choisie n'est plus disponible. Rechargez la page." };
    const choices: { course: Course; dishId: string; name: string }[] = [];
    for (const course of f.courses) {
      const picked = formulaChoices(f, course, menu).find((d) => d.id === item.choices?.[course]);
      if (!picked) return { error: `Choisissez ${COURSE_LABEL[course].toLowerCase()} pour la formule « ${f.name} ».` };
      choices.push({ course, dishId: picked.id, name: picked.name });
    }
    lines.push({ kind: "formula", formulaId: f.id, name: f.name, quantity: 1, unitCents: f.priceCents, choices });
  }
  // Dishes first in menu order, then formulas.
  const rank = (l: PreorderLine) => (l.kind === "dish" ? COURSES.indexOf(l.course) : 10);
  lines.sort((a, b) => rank(a) - rank(b));
  if (lines.length === 0) return { error: "Votre commande est vide." };
  return { lines, totalCents: lines.reduce((n, l) => n + l.quantity * l.unitCents, 0) };
}
