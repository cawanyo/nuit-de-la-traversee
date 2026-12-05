"use server";

import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { newId, read, write } from "@/lib/db";
import { layoutMail, sendMail } from "@/lib/mail";
import { formatLongDate, formatTime } from "@/lib/format";
import { markOrderPaid, paymentsLive, siteUrl, startCheckout } from "@/lib/payments";
import { ticketStock } from "@/lib/raffle";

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
  const mail = layoutMail("Votre place est réservée", [
    `Bonjour ${reg.firstName},`,
    `Votre inscription à la Nuit de la Traversée est confirmée pour ${reg.guests} personne${reg.guests > 1 ? "s" : ""}.`,
    `Rendez-vous le ${formatLongDate(event.date)}, portes à ${formatTime(event.doorsOpen)}, louange à ${formatTime(event.start)}.`,
    `Lieu : ${event.venueName}, ${event.street}, ${event.city}.`,
    `Votre numéro d'inscription : ${reg.id.toUpperCase()}. Présentez le QR code de votre PDF à l'entrée.`,
    `Votre PDF d'inscription : ${siteUrl()}${pdf}`,
  ]);
  await sendMail({ to: reg.email, subject: "Inscription confirmée — Nuit de la Traversée", ...mail });
  return { ok: true, message: reg.email, values: { firstName: reg.firstName, ref: reg.id.toUpperCase(), pdf } };
}

/* ───────── Tombola ───────── */

const raffleSchema = z.object({
  name: text(80).min(2, "Indiquez votre nom."),
  email,
  quantity: z.coerce.number().int().min(1, "Choisissez au moins un ticket."),
});

export async function buyTickets(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = raffleSchema.safeParse(values(fd));
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: values(fd) };
  const { event } = await read();
  const { name, email: mail, quantity } = parsed.data;
  if (quantity > event.maxTicketsPerOrder)
    return { errors: { quantity: `${event.maxTicketsPerOrder} tickets au maximum par commande.` }, values: values(fd) };

  const order = await write((db) => {
    // Checked inside the write so two buyers can never take the same last tickets.
    const { left } = ticketStock(db);
    if (quantity > left) return { left };
    const o = {
      id: newId(),
      createdAt: new Date().toISOString(),
      name,
      email: mail,
      quantity,
      amountCents: quantity * db.event.ticketPriceCents,
      status: "en attente" as const,
      provider: paymentsLive() ? ("stripe" as const) : ("demo" as const),
      ticketNumbers: [],
      token: randomBytes(18).toString("base64url"),
    };
    db.raffleOrders.push(o);
    return o;
  });
  if (!("id" in order))
    return {
      errors: { quantity: order.left === 0 ? "Tous les tickets sont vendus." : `Il reste ${order.left} ticket${order.left > 1 ? "s" : ""}.` },
      values: values(fd),
    };

  let url: string;
  try {
    const checkout = await startCheckout({ id: order.id, email: order.email, quantity, unitCents: event.ticketPriceCents });
    url = checkout.url;
    if (checkout.ref) await write((db) => void (db.raffleOrders.find((o) => o.id === order.id)!.providerRef = checkout.ref));
  } catch (e) {
    console.error(e);
    await write((db) => void (db.raffleOrders.find((o) => o.id === order.id)!.status = "annulée"));
    return { message: "Le paiement n'a pas pu démarrer. Réessayez dans un instant.", values: values(fd) };
  }
  redirect(url);
}

/** Local demo only: stands in for the payment provider while Stripe is not configured. */
export async function confirmDemoPayment(fd: FormData) {
  if (paymentsLive()) redirect("/tombola");
  const id = String(fd.get("orderId") ?? "");
  const paid = await markOrderPaid(id, "demo");
  if (!paid.ok) redirect("/tombola?complet=1");
  redirect(`/tombola/merci?commande=${id}`);
}
