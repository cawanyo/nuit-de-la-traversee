import type { Raffle, TicketOrder } from "./types";

/**
 * How long an order sent to the card payment keeps its numbers. Stripe needs a Checkout session to
 * live at least 30 minutes; the hold outlasts it, so a number can never be paid for twice.
 */
export const CHECKOUT_MINUTES = 31;
export const HOLD_MINUTES = 33;

/** An order waiting for its card payment whose hold has run out: its numbers are free again. */
export const lapsed = (o: TicketOrder, now = Date.now()) =>
  o.status === "en attente" && (!o.holdUntil || new Date(o.holdUntil).getTime() < now);

/** Numbers held by orders that are neither cancelled nor lapsed. */
export function takenNumbers(orders: TicketOrder[], now = Date.now()): Set<number> {
  return new Set(orders.filter((o) => o.status !== "annulée" && !lapsed(o, now)).flatMap((o) => o.numbers));
}

/** How many tickets the range holds, how many are taken and how many are left. */
export function ticketStock(raffle: Raffle, orders: TicketOrder[]) {
  const total = Math.max(0, raffle.lastTicket - raffle.firstTicket + 1);
  const taken = [...takenNumbers(orders)].filter((n) => n >= raffle.firstTicket && n <= raffle.lastTicket).length;
  return { total, taken, left: Math.max(0, total - taken) };
}

/** The lowest free numbers of the range, or null when fewer than `quantity` are left. */
export function allocate(raffle: Raffle, orders: TicketOrder[], quantity: number): number[] | null {
  const taken = takenNumbers(orders);
  const out: number[] = [];
  for (let n = raffle.firstTicket; n <= raffle.lastTicket && out.length < quantity; n++) if (!taken.has(n)) out.push(n);
  return out.length === quantity ? out : null;
}

/** Status as organizers read it. */
export const statusLabel = (o: TicketOrder) =>
  o.status === "réservée" ? "à encaisser" : lapsed(o) ? "paiement abandonné" : o.status === "en attente" ? "paiement en cours" : o.status;
