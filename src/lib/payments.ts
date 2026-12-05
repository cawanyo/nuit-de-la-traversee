import "server-only";
import Stripe from "stripe";
import { read, write } from "./db";
import { sendMail, layoutMail } from "./mail";
import { formatEuro, formatTime } from "./format";
import { ticketsPdf } from "./pdf";
import { HOLD_MINUTES, freeTicketNumbers } from "./raffle";
import type { RaffleOrder } from "./types";

export const paymentsLive = () => Boolean(process.env.STRIPE_SECRET_KEY);

const stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY!);

export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const ticketsPdfPath = (o: Pick<RaffleOrder, "token">) => `/tombola/tickets/${o.token}`;

/** Creates a Stripe Checkout session, or returns the local demo payment page when Stripe is not configured. */
export async function startCheckout(order: { id: string; email: string; quantity: number; unitCents: number }) {
  if (!paymentsLive()) return { url: `/tombola/paiement?commande=${order.id}`, ref: undefined };
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "fr",
    customer_email: order.email,
    line_items: [
      {
        quantity: order.quantity,
        price_data: {
          currency: "eur",
          unit_amount: order.unitCents,
          product_data: { name: "Ticket de tombola — Nuit de la Traversée" },
        },
      },
    ],
    metadata: { orderId: order.id },
    // The tickets stay set aside for this long; after that Stripe refuses the payment.
    expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60 + 60,
    success_url: `${siteUrl()}/tombola/merci?commande=${order.id}`,
    cancel_url: `${siteUrl()}/tombola?annule=1`,
  });
  return { url: session.url!, ref: session.id };
}

export function verifyWebhook(body: string, signature: string) {
  return stripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
}

/**
 * Asks Stripe where a pending order stands. Used when the buyer comes back from Checkout,
 * so the tickets arrive even if the webhook is late or not configured.
 */
export async function syncStripeOrder(order: RaffleOrder) {
  if (!paymentsLive() || order.provider !== "stripe" || order.status !== "en attente" || !order.providerRef) return;
  const session = await stripe().checkout.sessions.retrieve(order.providerRef);
  if (session.payment_status === "paid") await markOrderPaid(order.id, session.id, { paymentTaken: true });
  else if (session.status === "expired") await cancelPendingOrder(order.id);
}

export async function cancelPendingOrder(orderId: string) {
  await write((db) => {
    const o = db.raffleOrders.find((x) => x.id === orderId);
    if (o && o.status === "en attente") o.status = "annulée";
  });
}

type PaidResult = { ok: true } | { ok: false; reason: "introuvable" | "stock" };

/**
 * Marks an order paid, gives it the next free ticket numbers, and emails the tickets PDF. Safe to call twice.
 * When the money is already taken (Stripe) the order is recorded even if the range ran short,
 * and the organizers are warned so they can refund the missing tickets.
 */
export async function markOrderPaid(orderId: string, providerRef?: string, opts: { paymentTaken?: boolean } = {}): Promise<PaidResult> {
  const result = await write((db) => {
    const o = db.raffleOrders.find((x) => x.id === orderId);
    if (!o) return { ok: false as const, reason: "introuvable" as const };
    if (o.status === "payée") return { ok: true as const, order: null };
    const numbers = freeTicketNumbers(db, o.quantity, opts.paymentTaken);
    if (!numbers) return { ok: false as const, reason: "stock" as const };
    const short = o.quantity - numbers.length;
    o.status = "payée";
    if (providerRef) o.providerRef = providerRef;
    o.ticketNumbers = numbers;
    return { ok: true as const, order: { ...o }, event: db.event, short };
  });
  if (!result.ok) return result;
  if (!result.order) return { ok: true };
  const { order, event, short } = result;

  if (short > 0) {
    console.error(`[tombola] commande ${order.id} payée mais ${short} ticket(s) sans numéro : plage épuisée`);
    await sendMail({
      to: event.contactEmail,
      subject: `[Tombola] Commande ${order.id.toUpperCase()} à rembourser en partie`,
      ...layoutMail("Tickets épuisés pendant un paiement", [
        `La commande ${order.id.toUpperCase()} de ${order.name} (${order.email}) a payé ${order.quantity} tickets.`,
        `Il ne restait que ${order.ticketNumbers.length} numéro(s). Remboursez ${short} ticket(s) depuis le tableau de bord Stripe.`,
      ]),
    });
  }

  if (order.ticketNumbers.length === 0) return { ok: true };
  const pdf = await ticketsPdf(order, event);
  const plural = order.ticketNumbers.length > 1;
  const mail = layoutMail(plural ? "Vos tickets de tombola" : "Votre ticket de tombola", [
    `Bonjour ${order.name},`,
    `Votre paiement de ${formatEuro(order.amountCents)} est confirmé.`,
    `${plural ? "Vos numéros" : "Votre numéro"} : ${order.ticketNumbers.join(", ")}.`,
    `${plural ? "Vos tickets sont" : "Votre ticket est"} en pièce jointe, et ici : ${siteUrl()}${ticketsPdfPath(order)}`,
    `Tirage pendant la soirée, à ${formatTime(event.drawTime)}.`,
  ]);
  await sendMail({
    to: order.email,
    subject: "Vos tickets de tombola — Nuit de la Traversée",
    ...mail,
    attachments: [{ filename: `tickets-tombola-${order.id.toUpperCase()}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  return { ok: true };
}

/** For the thanks page: the order as it stands after asking Stripe once. */
export async function freshOrder(id: string | undefined) {
  if (!id) return null;
  let { raffleOrders } = await read();
  const order = raffleOrders.find((o) => o.id === id);
  if (!order) return null;
  if (order.status === "en attente") {
    try {
      await syncStripeOrder(order);
    } catch (e) {
      console.error("[stripe] vérification du paiement impossible", e);
    }
    ({ raffleOrders } = await read());
  }
  return raffleOrders.find((o) => o.id === id) ?? null;
}
