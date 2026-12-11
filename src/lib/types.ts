export type ProgrammeItem = {
  id: string;
  time: string; // "20:30"
  title: string;
  description: string;
  highlight?: boolean;
};

export type EventInfo = {
  name: string;
  subtitle: string;
  date: string; // ISO date of the evening, e.g. 2026-12-31
  doorsOpen: string;
  start: string;
  end: string;
  venueName: string;
  street: string;
  city: string;
  access: string;
  transport: string[];
  parking: string;
  contactEmail: string;
  contactPhone: string;
  capacity: number;
};

export type Registration = {
  id: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  guests: number; // total people including the registrant
  church?: string;
  note?: string;
  status: "confirmée" | "annulée";
  checkedIn: boolean;
  /** Secret part of the link to the registration PDF. */
  token?: string;
};

export type Course = "entree" | "plat" | "dessert" | "boisson";

/** The Village's caterer: one stand, one menu. */
export type Caterer = {
  name: string;
  description: string;
  /** Uploaded or bundled photo; empty means the default photo. */
  image: string;
  /** When false, the menu stays visible but the pre-order form is closed. */
  preorderOpen: boolean;
  /** Dishes can also be ordered one by one; when false, only set menus are offered. */
  aLaCarte: boolean;
  /** Shown above the order form, e.g. when and where to collect. */
  pickupNote: string;
};

export type Dish = {
  id: string;
  course: Course;
  name: string;
  description: string;
  priceCents: number;
  available: boolean;
};

/** A set menu: one dish per included course, at a fixed price. */
export type Formula = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  courses: Course[];
  /** Dishes the guest may pick from; empty means every available dish of the included courses. */
  dishIds: string[];
  available: boolean;
};

export type PreorderLine =
  | { kind: "dish"; dishId: string; name: string; course: Course; quantity: number; unitCents: number }
  | { kind: "formula"; formulaId: string; name: string; quantity: 1; unitCents: number; choices: { course: Course; dishId: string; name: string }[] };

export type Preorder = {
  id: string;
  createdAt: string;
  /** Last change made by the guest. */
  updatedAt?: string;
  name: string;
  email: string;
  note?: string;
  lines: PreorderLine[];
  totalCents: number;
  status: "confirmée" | "servie" | "annulée";
  /** Secret part of the link to the receipt PDF. */
  token: string;
};

export type Faq = { id: string; question: string; answer: string };

/* Tombola */

/** One prize of the raffle; the list order is the order shown on the site. */
export type Prize = {
  id: string;
  title: string;
  description: string;
  /** Uploaded photo; empty means the drawn cover only. */
  image: string;
};

export type Raffle = {
  /** Tickets can be reserved on the site. */
  open: boolean;
  priceCents: number;
  /** Tickets are numbered from firstTicket to lastTicket; that range is the whole stock. */
  firstTicket: number;
  lastTicket: number;
  maxPerOrder: number;
  /** Time of the draw, "HH:MM", or empty while it is not set. */
  drawTime: string;
  /** How and where reserved tickets are paid; printed on the ticket PDF. */
  paymentNote: string;
  /** Tickets are paid by card on the site (Stripe) when it is configured; otherwise on site. */
  payOnline: boolean;
};

export type TicketOrder = {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  quantity: number;
  amountCents: number;
  numbers: number[];
  /**
   * "en attente": sent to the card payment; its numbers are held until `holdUntil`.
   * "réservée": to be paid on site. Cancelled orders free their numbers.
   */
  status: "en attente" | "réservée" | "payée" | "annulée";
  /** Secret part of the link to the tickets PDF. */
  token: string;
  /** "carte" for a payment on the site, otherwise paid on site. */
  payment?: "carte" | "sur place";
  /** Stripe Checkout session of a card payment. */
  stripeSession?: string;
  /** Until when an order waiting for its card payment keeps its numbers. */
  holdUntil?: string;
  paidAt?: string;
};

export type Db = {
  event: EventInfo;
  programme: ProgrammeItem[];
  caterer: Caterer;
  menu: Dish[];
  formulas: Formula[];
  faq: Faq[];
  raffle: Raffle;
  lots: Prize[];
  ticketOrders: TicketOrder[];
  registrations: Registration[];
  preorders: Preorder[];
};
