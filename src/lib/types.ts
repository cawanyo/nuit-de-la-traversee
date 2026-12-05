export type ProgrammeItem = {
  id: string;
  time: string; // "20:30"
  title: string;
  description: string;
  highlight?: boolean;
};

export type VendorCategory = "traiteur" | "cafeteria" | "cocktails" | "autre";

export type Vendor = {
  id: string;
  name: string;
  category: VendorCategory;
  description: string;
  offer: string[];
  /** Uploaded or bundled photo; empty means the category's default photo. */
  image: string;
};

export type Prize = {
  id: string;
  rank: number;
  title: string;
  description: string;
  image?: string;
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
  ticketPriceCents: number;
  maxTicketsPerOrder: number;
  /** Raffle tickets are numbered from firstTicket to lastTicket; that range is the whole stock. */
  firstTicket: number;
  lastTicket: number;
  drawTime: string;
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

export type RaffleOrder = {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  quantity: number;
  amountCents: number;
  status: "en attente" | "payée" | "annulée";
  provider: "stripe" | "demo";
  providerRef?: string;
  ticketNumbers: number[];
  /** Secret part of the link to the tickets PDF. */
  token?: string;
};

export type Faq = { id: string; question: string; answer: string };

export type Db = {
  event: EventInfo;
  programme: ProgrammeItem[];
  vendors: Vendor[];
  prizes: Prize[];
  faq: Faq[];
  registrations: Registration[];
  raffleOrders: RaffleOrder[];
};
