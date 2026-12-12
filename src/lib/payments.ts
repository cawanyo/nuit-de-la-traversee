import "server-only";
import { after } from "next/server";
import Stripe from "stripe";
import { read, write } from "./db";
import { formatEuro, formatTime } from "./format";
import { eventParts, layoutMail, sendMail } from "./mail";
import { ticketsPdf } from "./pdf";
import { CHECKOUT_MINUTES, takenNumbers } from "./raffle";
import { siteUrl } from "./site";
import type { EventInfo, Raffle, TicketOrder } from "./types";

/*
 * Card payment of raffle tickets with Stripe Checkout.
 * Needs STRIPE_SECRET_KEY, and STRIPE_WEBHOOK_SECRET for the webhook at /api/stripe/webhook.
 * Without the secret key, tickets are reserved and paid on site as before.
 */

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | undefined;
const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));

export const ticketsLink = (o: Pick<TicketOrder, "token">) => `/tombola/tickets/${o.token}`;

/** Opens a Checkout session for an order waiting for its card payment; returns the page to send the buyer to. */
export async function startCheckout(order: TicketOrder, raffle: Raffle, event: EventInfo): Promise<{ url: string; session: string }> {
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "fr",
    // Card only, and the email is not sent ahead: Stripe offers no Link code to a known address.
    allowed_payment_method_types: ["card"],
    client_reference_id: order.id,
    line_items: [
      {
        quantity: order.quantity,
        price_data: {
          currency: "eur",
          unit_amount: raffle.priceCents,
          product_data: {
            name: `Ticket de tombola — ${event.name}`,
            description: `Numéro${order.numbers.length > 1 ? "s" : ""} ${order.numbers.join(", ")}`,
          },
        },
      },
    ],
    metadata: { ticketOrder: order.id },
    payment_intent_data: { description: `Tombola ${event.name}, réservation ${order.id.toUpperCase()}`, metadata: { ticketOrder: order.id } },
    // Stripe refuses the payment once the session expires; the numbers stay held a little longer.
    expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
    success_url: `${siteUrl()}/tombola/merci?t=${order.token}`,
    cancel_url: `${siteUrl()}/tombola/annuler/${order.token}`,
  });
  return { url: session.url!, session: session.id };
}

export function verifyWebhook(body: string, signature: string) {
  return stripe().webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET ?? "");
}

/** Emails the tickets PDF: as paid for a card payment, as to be paid on site otherwise. */
export async function sendTickets(order: TicketOrder, event: EventInfo, raffle: Raffle) {
  const ref = order.id.toUpperCase();
  const plural = order.numbers.length > 1;
  const paid = order.status === "payée";
  const pdf = await ticketsPdf(order, event, raffle);
  const t = plural ? "vos tickets" : "votre ticket";
  const mail = layoutMail(paid ? (plural ? "Vos tickets de tombola" : "Votre ticket de tombola") : plural ? "Vos tickets sont réservés" : "Votre ticket est réservé", [
    { p: `Bonjour ${order.name},` },
    { p: "Merci de participer à la tombola de la Nuit de la Traversée !" },
    paid
      ? { p: `Votre paiement de ${formatEuro(order.amountCents)} est bien confirmé.` }
      : { p: `${plural ? "Vos tickets sont bien réservés" : "Votre ticket est bien réservé"} : ${formatEuro(order.amountCents)} à régler sur place.` },
    ...eventParts(event),
    { heading: plural ? "Vos tickets de tombola" : "Votre ticket de tombola" },
    { field: [plural ? "Vos numéros" : "Votre numéro", order.numbers.join(", ")] },
    { field: ["Numéro de réservation", ref] },
    !paid && { field: ["À régler sur place", formatEuro(order.amountCents)] },
    { p: `${t.replace(/^./, (c) => c.toUpperCase())} ${plural ? "sont" : "est"} en pièce jointe et disponible${plural ? "s" : ""} en ligne :` },
    { button: [plural ? "Voir mes tickets" : "Voir mon ticket", `${siteUrl()}${ticketsLink(order)}`] },
    !paid && raffle.paymentNote && { note: raffle.paymentNote },
    { p: raffle.drawTime ? `Le tirage aura lieu sur scène à ${formatTime(raffle.drawTime)}. Bonne chance !` : "Le tirage aura lieu sur scène pendant la soirée. Bonne chance !" },
  ]);
  await sendMail({
    to: order.email,
    subject: "Vos tickets de tombola — Nuit de la Traversée",
    ...mail,
    attachments: [{ filename: `tombola-${ref}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
}

/**
 * Records a card payment and emails the tickets. Safe to call more than once (webhook and return page).
 * The numbers were held for longer than Stripe accepts payments, so they are still this order's;
 * should they have been handed out anyway, the organizers are warned to refund.
 */
export async function markTicketsPaid(orderId: string) {
  const result = await write((db) => {
    const o = db.ticketOrders.find((x) => x.id === orderId);
    if (!o || o.status === "payée") return null;
    const others = takenNumbers(db.ticketOrders.filter((x) => x.id !== o.id));
    const clash = o.numbers.filter((n) => others.has(n));
    o.status = "payée";
    o.paidAt = new Date().toISOString();
    return { order: { ...o }, event: db.event, raffle: db.raffle, clash };
  });
  if (!result) return;
  const { order, event, raffle, clash } = result;
  // The return page and the webhook answer at once; the mails follow.
  after(() => notifyPaid(order, event, raffle, clash));
}

async function notifyPaid(order: TicketOrder, event: EventInfo, raffle: Raffle, clash: number[]) {
  if (clash.length) {
    console.error(`[tombola] réservation ${order.id} payée mais numéros déjà repris : ${clash.join(", ")}`);
    await sendMail({
      to: event.contactEmail,
      subject: `[Tombola] Réservation ${order.id.toUpperCase()} à vérifier`,
      ...layoutMail("Numéros en double après un paiement", [
        { p: `La réservation ${order.id.toUpperCase()} de ${order.name} (${order.email}) est payée par carte.` },
        { p: `Ses numéros ${clash.join(", ")} sont aussi attribués à une autre réservation. Remboursez-la depuis Stripe ou attribuez d'autres numéros.` },
      ], { sign: false }),
    });
  }
  await sendTickets(order, event, raffle);
}

/** Gives up an unpaid card order: its numbers are free again. */
export async function cancelPending(orderId: string) {
  await write((db) => {
    const o = db.ticketOrders.find((x) => x.id === orderId);
    if (o && o.status === "en attente") o.status = "annulée";
  });
}

/** Asks Stripe where an order waiting for its payment stands, in case the webhook is late or missing. */
export async function syncOrder(order: TicketOrder) {
  if (order.status !== "en attente" || !order.stripeSession || !stripeConfigured()) return;
  const session = await stripe().checkout.sessions.retrieve(order.stripeSession);
  if (session.payment_status === "paid") await markTicketsPaid(order.id);
  else if (session.status === "expired") await cancelPending(order.id);
}

/** The buyer left Checkout without paying: closes the session so it cannot be paid later, then frees the numbers. */
export async function abandonCheckout(order: TicketOrder) {
  if (order.status !== "en attente") return;
  if (order.stripeSession && stripeConfigured()) {
    try {
      const session = await stripe().checkout.sessions.retrieve(order.stripeSession);
      if (session.payment_status === "paid") return markTicketsPaid(order.id);
      if (session.status === "open") await stripe().checkout.sessions.expire(order.stripeSession);
    } catch (e) {
      // Leave the order as it is: the hold runs out on its own and the webhook still settles it.
      console.error("[stripe] fermeture de la session impossible", e);
      return;
    }
  }
  await cancelPending(order.id);
}

/** For the return page: the order by its secret token, after asking Stripe once if still unpaid. */
export async function orderForReturn(token: string) {
  const find = async () => (await read()).ticketOrders.find((o) => o.token === token) ?? null;
  const order = await find();
  if (!order || order.status !== "en attente") return order;
  try {
    await syncOrder(order);
  } catch (e) {
    console.error("[stripe] vérification du paiement impossible", e);
  }
  return find();
}
