"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { newId, read, write } from "@/lib/db";
import { markOrderPaid } from "@/lib/payments";
import { removeUpload, saveUpload } from "@/lib/uploads";
import type { Vendor, VendorCategory } from "@/lib/types";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const lines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);
const done = (path: string, msg = "Enregistré", kind: "ok" | "err" = "ok"): never => {
  revalidatePath("/", "layout");
  redirect(`${path}?${kind}=${encodeURIComponent(msg)}&t=${Date.now()}`);
};

/** Applies the photo part of a form: a new file replaces the old one, "removePhoto" clears it. */
async function nextPhoto(fd: FormData, previous: string | undefined, back: string): Promise<string> {
  const upload = await saveUpload(fd.get("photo"));
  if (upload && "error" in upload) done(back, upload.error, "err");
  if (upload && "src" in upload) {
    await removeUpload(previous);
    return upload.src;
  }
  if (fd.get("removePhoto") === "1") {
    await removeUpload(previous);
    return "";
  }
  return previous ?? "";
}

/* Session */

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const key = "admin";
  const a = attempts.get(key);
  if (a && a.until > Date.now()) return { error: "Trop d'essais. Réessayez dans une minute." };
  if (!checkPassword(s(fd, "password"))) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(key, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
    await new Promise((r) => setTimeout(r, 400));
    return { error: "Mot de passe incorrect." };
  }
  attempts.delete(key);
  await startSession();
  redirect("/organisateur");
}

export async function logout() {
  await endSession();
  redirect("/organisateur/connexion");
}

/* Inscriptions */

export async function setRegistrationStatus(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const status = s(fd, "status") === "annulée" ? "annulée" : "confirmée";
  await write((db) => {
    const r = db.registrations.find((x) => x.id === id);
    if (r) r.status = status;
  });
  revalidatePath("/organisateur", "layout");
}

export async function toggleCheckIn(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  await write((db) => {
    const r = db.registrations.find((x) => x.id === id);
    if (r) r.checkedIn = !r.checkedIn;
  });
  revalidatePath("/organisateur", "layout");
}

/* Tombola */

export async function markPaidManually(fd: FormData) {
  await requireAdmin();
  const paid = await markOrderPaid(s(fd, "id"), "manuel");
  if (!paid.ok) done("/organisateur/tombola", "Plus assez de numéros libres pour cette commande", "err");
  done("/organisateur/tombola", "Commande payée, tickets envoyés");
}

export async function cancelOrder(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  await write((db) => {
    const o = db.raffleOrders.find((x) => x.id === id);
    if (o && o.status === "en attente") o.status = "annulée";
  });
  revalidatePath("/organisateur", "layout");
}

export async function savePrize(fd: FormData) {
  await requireAdmin();
  const back = "/organisateur/tombola";
  const id = s(fd, "id");
  const title = s(fd, "title");
  if (!title) done(back, "Le nom du lot est obligatoire", "err");
  const { prizes } = await read();
  const existing = prizes.find((p) => p.id === id);
  const image = await nextPhoto(fd, existing?.image, back);
  const rank = Math.max(1, Math.round(Number(s(fd, "rank")) || prizes.length + 1));
  await write((db) => {
    const others = db.prizes.filter((p) => p.id !== id).sort((a, b) => a.rank - b.rank);
    const prize = { id: existing?.id ?? newId(), rank, title, description: s(fd, "description"), image };
    others.splice(Math.min(rank - 1, others.length), 0, prize);
    db.prizes = others.map((p, i) => ({ ...p, rank: i + 1 }));
  });
  done(back, existing ? "Lot mis à jour" : "Lot ajouté");
}

export async function deletePrize(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const { prizes } = await read();
  await removeUpload(prizes.find((p) => p.id === id)?.image);
  await write((db) => {
    db.prizes = db.prizes
      .filter((p) => p.id !== id)
      .sort((a, b) => a.rank - b.rank)
      .map((p, i) => ({ ...p, rank: i + 1 }));
  });
  done("/organisateur/tombola", "Lot supprimé");
}

/* Prestataires */

const CATEGORIES: VendorCategory[] = ["traiteur", "cafeteria", "cocktails", "autre"];

export async function saveVendor(fd: FormData) {
  await requireAdmin();
  const back = "/organisateur/prestataires";
  const id = s(fd, "id");
  const category = s(fd, "category") as VendorCategory;
  const name = s(fd, "name");
  if (!name) done(back, "Le nom est obligatoire", "err");
  const { vendors } = await read();
  const existing = vendors.find((v) => v.id === id);
  const image = await nextPhoto(fd, existing?.image, back);
  const data = {
    name,
    category: CATEGORIES.includes(category) ? category : "autre",
    description: s(fd, "description"),
    offer: lines(s(fd, "offer")),
    image,
  } satisfies Omit<Vendor, "id">;
  await write((db) => {
    const v = db.vendors.find((x) => x.id === id);
    if (v) Object.assign(v, data);
    else db.vendors.push({ id: newId(), ...data });
  });
  done(back, existing ? "Prestataire mis à jour" : "Prestataire ajouté");
}

export async function deleteVendor(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const { vendors } = await read();
  await removeUpload(vendors.find((v) => v.id === id)?.image);
  await write((db) => void (db.vendors = db.vendors.filter((v) => v.id !== id)));
  done("/organisateur/prestataires", "Prestataire supprimé");
}

/* Programme */

export async function saveProgramme(fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("id").map(String);
  const highlights = new Set(fd.getAll("highlight").map(String));
  const items = ids
    .map((id, i) => ({
      id: id || newId(),
      time: String(fd.getAll("time")[i] ?? "").trim(),
      title: String(fd.getAll("title")[i] ?? "").trim(),
      description: String(fd.getAll("description")[i] ?? "").trim(),
      highlight: highlights.has(String(i)),
    }))
    .filter((p) => p.title && /^\d{2}:\d{2}$/.test(p.time));
  // Order the night from the evening through to the early hours.
  const key = (t: string) => (t < "12:00" ? `1${t}` : `0${t}`);
  items.sort((a, b) => key(a.time).localeCompare(key(b.time)));
  await write((db) => void (db.programme = items));
  done("/organisateur/programme", "Programme enregistré");
}

/* Événement et FAQ */

const eventSchema = z.object({
  name: z.string().min(1),
  subtitle: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  doorsOpen: z.string().regex(/^\d{2}:\d{2}$/),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  drawTime: z.string().regex(/^\d{2}:\d{2}$/),
  venueName: z.string(),
  street: z.string(),
  city: z.string(),
  access: z.string(),
  parking: z.string(),
  contactEmail: z.string().email(),
  contactPhone: z.string(),
  ticketPrice: z.coerce.number().min(0.5).max(1000),
  maxTicketsPerOrder: z.coerce.number().int().min(1).max(200),
  firstTicket: z.coerce.number().int().min(1).max(999999),
  lastTicket: z.coerce.number().int().min(1).max(999999),
  capacity: z.coerce.number().int().min(1).max(100000),
});

export async function saveEvent(fd: FormData) {
  await requireAdmin();
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]));
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) done("/organisateur/evenement", "Vérifiez les champs : format invalide", "err");
  if (parsed.data!.lastTicket < parsed.data!.firstTicket) done("/organisateur/evenement", "Le dernier numéro doit suivre le premier", "err");
  const { ticketPrice, ...rest } = parsed.data!;
  await write((db) => {
    db.event = { ...db.event, ...rest, ticketPriceCents: Math.round(ticketPrice * 100), transport: lines(String(fd.get("transport") ?? "")) };
  });
  done("/organisateur/evenement", "Informations enregistrées");
}

export async function saveFaq(fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("id").map(String);
  const faq = ids
    .map((id, i) => ({
      id: id || newId(),
      question: String(fd.getAll("question")[i] ?? "").trim(),
      answer: String(fd.getAll("answer")[i] ?? "").trim(),
    }))
    .filter((f) => f.question && f.answer);
  await write((db) => void (db.faq = faq));
  done("/organisateur/evenement", "Questions fréquentes enregistrées");
}
