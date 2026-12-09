"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { newId, write } from "@/lib/db";
import { layoutMail, sendMail } from "@/lib/mail";
import { formatEuro, formatLongDate, formatTime } from "@/lib/format";
import { priceCart, type CartInput } from "@/lib/menu";
import { receiptPdf } from "@/lib/pdf";
import type { Preorder } from "@/lib/types";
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

/* ───────── Pré-commande au Village ───────── */

const preorderSchema = z.object({
  name: text(80).min(2, "Indiquez votre nom."),
  email,
  note: text(300).optional(),
});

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

  const result = await write((db) => {
    if (!db.caterer.preorderOpen) return { error: "Les pré-commandes sont fermées." };
    const priced = priceCart(cart, db.menu, db.formulas);
    if ("error" in priced) return priced;
    const order: Preorder = {
      id: newId(),
      createdAt: new Date().toISOString(),
      name: parsed.data.name,
      email: parsed.data.email,
      note: parsed.data.note || undefined,
      ...priced,
      status: "confirmée",
      token: randomBytes(18).toString("base64url"),
    };
    db.preorders.push(order);
    return { order, event: db.event, caterer: db.caterer };
  });
  if ("error" in result) return { message: result.error, values: raw };

  const { order, event, caterer } = result;
  const receipt = `/village/recu/${order.token}`;
  const pdf = await receiptPdf(order, event, caterer);
  const mail = layoutMail("Votre pré-commande est enregistrée", [
    `Bonjour ${order.name},`,
    `Votre pré-commande n° ${order.id.toUpperCase()} est enregistrée : ${formatEuro(order.totalCents)} à régler sur place.`,
    caterer.pickupNote,
    `Votre reçu est en pièce jointe, et ici : ${siteUrl()}${receipt}`,
  ].filter(Boolean));
  await sendMail({
    to: order.email,
    subject: "Votre pré-commande — Nuit de la Traversée",
    ...mail,
    attachments: [{ filename: `precommande-${order.id.toUpperCase()}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  return { ok: true, message: order.email, values: { name: order.name, ref: order.id.toUpperCase(), pdf: receipt, total: formatEuro(order.totalCents) } };
}
