import type { Db, RaffleOrder } from "./types";

/** How long an unpaid order keeps its tickets aside; matches the Stripe Checkout session lifetime. */
export const HOLD_MINUTES = 30;

export const isHeld = (o: RaffleOrder, now = Date.now()) =>
  o.status === "en attente" && now - new Date(o.createdAt).getTime() < HOLD_MINUTES * 60_000;

/** Tickets sold, set aside for payments in progress, and still on sale. */
export function ticketStock(db: Pick<Db, "event" | "raffleOrders">, now = Date.now()) {
  const total = Math.max(0, db.event.lastTicket - db.event.firstTicket + 1);
  const { firstTicket: first, lastTicket: last } = db.event;
  const sold = db.raffleOrders
    .filter((o) => o.status === "payée")
    .reduce((n, o) => n + o.ticketNumbers.filter((t) => t >= first && t <= last).length, 0);
  const held = db.raffleOrders.filter((o) => isHeld(o, now)).reduce((n, o) => n + o.quantity, 0);
  return { total, sold, held, left: Math.max(0, total - sold - held) };
}

/** The lowest unused numbers in the range; null when fewer than `count` are left, unless `partial`. */
export function freeTicketNumbers(db: Pick<Db, "event" | "raffleOrders">, count: number, partial = false): number[] | null {
  const used = new Set(db.raffleOrders.flatMap((o) => (o.status === "payée" ? o.ticketNumbers : [])));
  const out: number[] = [];
  for (let n = db.event.firstTicket; n <= db.event.lastTicket && out.length < count; n++) if (!used.has(n)) out.push(n);
  return out.length === count || partial ? out : null;
}
