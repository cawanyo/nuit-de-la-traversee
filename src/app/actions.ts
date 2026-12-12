"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { newId, read, write } from "@/lib/db";
import { eventParts, layoutMail, sendMail } from "@/lib/mail";
import { formatEuro } from "@/lib/format";
import { priceCart, type CartInput } from "@/lib/menu";
import { receiptPdf } from "@/lib/pdf";
import { HOLD_MINUTES, allocate, ticketStock } from "@/lib/raffle";
import { cancelPending, sendTickets, startCheckout, stripeConfigured, ticketsLink } from "@/lib/payments";
import type { Preorder, TicketOrder } from "@/lib/types";
import { siteUrl } from "@/lib/site";

export type FormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
};

const text = (max: number) => z.string().trim().max(max);
const email = z.string().trim().toLowerCase().email("Cette adresse email ne semble pas valide.");

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0]);
    out[k] ??= issue.message;
  }
  return out;
}

const values = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

/* ───────── Inscription ───────── */

const registrationSchema = z.object({
  firstName: text(60).min(1, "Indiquez votre prénom."),
  lastName: text(60).min(1, "Indiquez votre nom."),
  email,
  phone: text(30).optional(),
  guests: z.coerce.number().int().min(1, "Au moins une personne.").max(10, "Au-delà de 10 personnes, écrivez-nous."),
  church: text(120).optional(),
  note: text(500).optional(),
  consent: z.literal("on", { message: "Cochez cette case pour confirmer." }),
});

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: true }; // honeypot
  const parsed = registrationSchema.safeParse(values(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: values(fd) };
  const d = parsed.data;

  const result = await write((db) => {
    const taken = db.registrations.filter((r) => r.status === "confirmée").reduce((n, r) => n + r.guests, 0);
    if (taken + d.guests > db.event.capacity) return { full: true as const };
    const existing = db.registrations.find((r) => r.email === d.email && r.status === "confirmée");
    if (existing) return { duplicate: true as const };
    const reg = {
      id: newId(),
      createdAt: new Date().toISOString(),
      firstName: d.firstName,
      lastName: d.lastName,
      email: d.email,
      phone: d.phone || undefined,
      guests: d.guests,
      church: d.church || undefined,
      note: d.note || undefined,
      status: "confirmée" as const,
      checkedIn: false,
      token: randomBytes(18).toString("base64url"),
    };
    db.registrations.push(reg);
    return { reg, event: db.event };
  });

  if ("full" in result)
    return { message: "La salle est complète. Écrivez-nous depuis la page Contact pour la liste d'attente.", values: values(fd) };
  if ("duplicate" in result)
    return {
      errors: { email: "Une inscription existe déjà avec cette adresse. Pour la modifier, écrivez-nous depuis la page Contact." },
      values: values(fd),
    };

  const { reg, event } = result;
  const pdf = `/inscription/billet/${reg.token}`;
  const mail = layoutMail("Votre inscription est confirmée", [
    { p: `Bonjour ${reg.firstName},` },
    { p: `Quelle joie de vous compter parmi nous pour la Nuit de la Traversée ${event.date.slice(0, 4)} !` },
    { p: `Votre inscription est bien confirmée pour ${reg.guests} personne${reg.guests > 1 ? "s" : ""}.` },
    ...eventParts(event),
    { heading: "Vos informations de réservation" },
    { field: ["Numéro d'inscription", reg.id.toUpperCase()] },
    { p: "Votre billet est disponible au format PDF :" },
    { button: ["Accéder à mon billet et télécharger mon QR code", `${siteUrl()}${pdf}`] },
    { note: "Pensez à télécharger votre PDF et à présenter le QR code de votre billet à l'entrée pour accéder à l'événement." },
    { p: "Nous avons hâte de vous accueillir pour terminer cette année ensemble dans la joie et la communion !" },
  ]);
  // Mails leave once the answer is sent: the guest never waits on the mail server.
  after(() => sendMail({ to: reg.email, subject: "Inscription confirmée — Nuit de la Traversée", ...mail }));
  return { ok: true, message: reg.email, values: { firstName: reg.firstName, ref: reg.id.toUpperCase(), pdf } };
}

/* ───────── Pré-commande au Village ───────── */

const preorderSchema = z.object({
  name: text(80).min(2, "Indiquez votre nom."),
  email,
  note: text(300).optional(),
});

/** Where a guest changes or cancels an order: only the order number is needed. */
const MANAGE = "/village/commande";

export async function placePreorder(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: true }; // honeypot
  const raw = values(fd);
  const parsed = preorderSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };
  let cart: CartInput;
  try {
    cart = JSON.parse(String(fd.get("cart") ?? "{}"));
  } catch {
    return { message: "Votre panier n'a pas pu être lu. Rechargez la page.", values: raw };
  }
  // Present when the guest edits an existing order.
  const token = String(fd.get("token") ?? "");

  const result = await write((db) => {
    if (!db.caterer.preorderOpen) return { error: "Les pré-commandes sont fermées : la commande ne peut plus être modifiée." };
    if (!db.caterer.aLaCarte && Object.values(cart.dishes ?? {}).some((n) => Number(n) > 0))
      return { error: "Les plats ne se commandent plus à l'unité : choisissez une formule." };
    const priced = priceCart(cart, db.menu, db.formulas);
    if ("error" in priced) return priced;
    const details = { name: parsed.data.name, email: parsed.data.email, note: parsed.data.note || undefined, ...priced };
    if (token) {
      const existing = db.preorders.find((o) => o.token === token);
      if (!existing || existing.status === "annulée") return { error: "Cette commande a été supprimée." };
      if (existing.status === "servie") return { error: "Cette commande a déjà été servie : elle ne peut plus être modifiée." };
      Object.assign(existing, details, { updatedAt: new Date().toISOString() });
      return { order: existing, event: db.event, caterer: db.caterer, changed: true };
    }
    const order: Preorder = {
      id: newId(),
      createdAt: new Date().toISOString(),
      ...details,
      status: "confirmée",
      token: randomBytes(18).toString("base64url"),
    };
    db.preorders.push(order);
    return { order, event: db.event, caterer: db.caterer, changed: false };
  });
  if ("error" in result) return { message: result.error, values: raw };

  const { order, event, caterer, changed } = result;
  const ref = order.id.toUpperCase();
  const receipt = `/village/recu/${order.token}`;
  const mail = layoutMail(changed ? "Votre pré-commande est modifiée" : "Votre pré-commande est enregistrée", [
    { p: `Bonjour ${order.name},` },
    changed
      ? { p: "Votre pré-commande au Village des Saveurs est bien modifiée. Ce nouveau reçu remplace le précédent." }
      : { p: "Merci pour votre pré-commande au Village des Saveurs ! Elle est bien enregistrée." },
    ...eventParts(event),
    { heading: "Votre commande" },
    { field: ["Numéro de commande", ref] },
    { field: ["Total à régler sur place", formatEuro(order.totalCents)] },
    { p: "Votre reçu est en pièce jointe et disponible en ligne :" },
    { button: ["Voir mon reçu", `${siteUrl()}${receipt}`] },
    caterer.pickupNote && { note: caterer.pickupNote },
    { p: `Pour modifier ou supprimer votre commande, entrez son numéro (${ref}) ici :` },
    { link: ["Gérer ma pré-commande", `${siteUrl()}${MANAGE}`] },
    { p: "Nous avons hâte de vous régaler au Village des Saveurs !" },
  ]);
  after(async () => {
    const pdf = await receiptPdf(order, event, caterer);
    await sendMail({
      to: order.email,
      subject: changed ? "Pré-commande modifiée — Nuit de la Traversée" : "Votre pré-commande — Nuit de la Traversée",
      ...mail,
      attachments: [{ filename: `precommande-${ref}.pdf`, content: pdf, contentType: "application/pdf" }],
    });
  });
  return { ok: true, message: order.email, values: { name: order.name, ref, pdf: receipt, total: formatEuro(order.totalCents), changed: changed ? "1" : "" } };
}

/** "n° ac15 b857", "#AC15B857"… → "ac15b857". */
const orderNumber = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/n°|#|\s|-/g, "");

/** Finds an order by its number and opens its edit page. */
export async function findPreorder(_: FormState, fd: FormData): Promise<FormState> {
  const id = orderNumber(fd.get("number"));
  const back = { values: { number: String(fd.get("number") ?? "") } };
  if (!/^[0-9a-f]{8}$/.test(id)) return { ...back, errors: { number: "Le numéro a 8 caractères, par exemple AC15B857. Il figure sur votre reçu." } };
  const { preorders } = await read();
  const order = preorders.find((o) => o.id === id);
  if (!order || order.status === "annulée") return { ...back, errors: { number: "Aucune commande en cours avec ce numéro." } };
  if (order.status === "servie") return { ...back, errors: { number: "Cette commande a déjà été servie." } };
  redirect(`${MANAGE}/${order.token}`);
}

/** The guest deletes their own order. It stays in the organizers' list as cancelled. */
export async function cancelOwnPreorder(_: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  const result = await write((db) => {
    const o = db.preorders.find((x) => x.token === token);
    if (!o || o.status === "annulée") return { error: "Cette commande a déjà été supprimée." };
    if (o.status === "servie") return { error: "Cette commande a déjà été servie." };
    o.status = "annulée";
    o.updatedAt = new Date().toISOString();
    return { order: o };
  });
  if ("error" in result) return { message: result.error };
  const { order } = result;
  const ref = order.id.toUpperCase();
  after(() => sendMail({
    to: order.email,
    subject: "Pré-commande supprimée — Nuit de la Traversée",
    ...layoutMail("Votre pré-commande est supprimée", [
      { p: `Bonjour ${order.name},` },
      { p: "Votre pré-commande au Village des Saveurs est bien supprimée. Vous n'avez rien à régler." },
      { field: ["Numéro de commande", ref] },
      { p: "Une envie vous reprend ? Vous pouvez en passer une nouvelle à tout moment :" },
      { button: ["Commander au Village des Saveurs", `${siteUrl()}/village`] },
      { p: "Nous avons hâte de vous retrouver pour terminer cette année ensemble dans la joie et la communion !" },
    ]),
  }));
  return { ok: true, values: { ref } };
}

/* ───────── Tombola ───────── */

const ticketSchema = z.object({
  name: text(80).min(2, "Indiquez votre nom."),
  email,
  quantity: z.coerce.number().int().min(1, "Choisissez au moins un ticket."),
});

/** Reserves the lowest free numbers; the tickets are paid at the evening. */
export async function reserveTickets(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: true }; // honeypot
  const raw = values(fd);
  const parsed = ticketSchema.safeParse(raw);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };
  const d = parsed.data;

  const card = stripeConfigured();
  // Numbers are picked inside the write, so two people can never get the same ticket.
  const result = await write((db) => {
    const { raffle } = db;
    if (!raffle.open) return { error: "La réservation des tickets est fermée." };
    if (d.quantity > raffle.maxPerOrder) return { tooMany: `${raffle.maxPerOrder} tickets au maximum par réservation.` };
    const { left } = ticketStock(raffle, db.ticketOrders);
    const numbers = allocate(raffle, db.ticketOrders, d.quantity);
    if (!numbers) return { tooMany: left === 0 ? "Tous les tickets sont partis." : `Il reste ${left} ticket${left > 1 ? "s" : ""}.` };
    const online = card && raffle.payOnline;
    const order: TicketOrder = {
      id: newId(),
      createdAt: new Date().toISOString(),
      name: d.name,
      email: d.email,
      quantity: d.quantity,
      amountCents: d.quantity * raffle.priceCents,
      numbers,
      status: online ? "en attente" : "réservée",
      token: randomBytes(18).toString("base64url"),
      payment: online ? "carte" : "sur place",
      ...(online && { holdUntil: new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString() }),
    };
    db.ticketOrders.push(order);
    return { order, event: db.event, raffle };
  });
  if ("error" in result) return { message: result.error, values: raw };
  if ("tooMany" in result) return { errors: { quantity: String(result.tooMany) }, values: raw };

  const { order, event, raffle } = result;
  if (order.status === "en attente") {
    let checkout: { url: string; session: string };
    try {
      checkout = await startCheckout(order, raffle, event);
    } catch (e) {
      console.error("[stripe] ouverture du paiement impossible", e);
      await cancelPending(order.id);
      return { message: "Le paiement par carte n'a pas pu s'ouvrir. Réessayez dans un instant.", values: raw };
    }
    await write((db) => {
      const o = db.ticketOrders.find((x) => x.id === order.id);
      if (o) o.stripeSession = checkout.session;
    });
    return { ok: true, values: { ...raw, checkout: checkout.url } };
  }

  after(() => sendTickets(order, event, raffle));
  const ref = order.id.toUpperCase();
  return { ok: true, message: order.email, values: { name: order.name, ref, pdf: ticketsLink(order), numbers: order.numbers.join(", "), total: formatEuro(order.amountCents) } };
}
