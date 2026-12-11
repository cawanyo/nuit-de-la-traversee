import type { Raffle, TicketOrder } from "./types";

/** Numbers held by orders that are not cancelled. */
export function takenNumbers(orders: TicketOrder[]): Set<number> {
  return new Set(orders.filter((o) => o.status !== "annulée").flatMap((o) => o.numbers));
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

export const PRIZE_KIND_LABEL = { lot: "Lot", prestation: "Prestation" } as const;
