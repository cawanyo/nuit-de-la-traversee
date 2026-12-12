"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { newId, read, write } from "@/lib/db";
import { removeUpload, saveUpload } from "@/lib/uploads";
import type { Course } from "@/lib/types";
import { lapsed, takenNumbers } from "@/lib/raffle";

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

/* Traiteur, menu et formules */

const MENU = "/organisateur/traiteur";
const COURSES: Course[] = ["entree", "plat", "dessert", "boisson"];

/** "12", "12,50" or "12.5" euros → cents; null when it is not a sensible price. */
function cents(v: string): number | null {
  const n = Number(v.replace(/\s|€/g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.round(n * 100) : null;
}

export async function saveCaterer(fd: FormData) {
  await requireAdmin();
  const name = s(fd, "name");
  if (!name) done(MENU, "Le nom du traiteur est obligatoire", "err");
  const { caterer } = await read();
  const image = await nextPhoto(fd, caterer.image, MENU);
  await write((db) => {
    db.caterer = {
      name,
      description: s(fd, "description"),
      pickupNote: s(fd, "pickupNote"),
      preorderOpen: fd.get("preorderOpen") === "on",
      aLaCarte: fd.get("aLaCarte") === "on",
      image,
    };
  });
  done(MENU, "Traiteur mis à jour");
}

export async function saveDish(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name");
  const course = s(fd, "course") as Course;
  const price = cents(s(fd, "price"));
  if (!name) done(MENU, "Le nom du plat est obligatoire", "err");
  if (!COURSES.includes(course)) done(MENU, "Choisissez entrée, plat, dessert ou boisson", "err");
  if (price === null) done(MENU, "Prix invalide, par exemple 12 ou 12,50", "err");
  const { menu } = await read();
  const existing = menu.find((d) => d.id === id);
  const data = { name, course, description: s(fd, "description"), priceCents: price!, available: fd.get("available") === "on" };
  await write((db) => {
    const d = db.menu.find((x) => x.id === id);
    if (d) Object.assign(d, data);
    else db.menu.push({ id: newId(), ...data });
  });
  done(MENU, existing ? "Plat mis à jour" : "Plat ajouté");
}

export async function deleteDish(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  await write((db) => {
    db.menu = db.menu.filter((d) => d.id !== id);
    for (const f of db.formulas) f.dishIds = f.dishIds.filter((x) => x !== id);
  });
  done(MENU, "Plat supprimé");
}

export async function saveFormula(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const name = s(fd, "name");
  const price = cents(s(fd, "price"));
  const courses = COURSES.filter((c) => fd.getAll("courses").includes(c));
  if (!name) done(MENU, "Le nom de la formule est obligatoire", "err");
  if (price === null) done(MENU, "Prix invalide, par exemple 16 ou 16,50", "err");
  if (courses.length === 0) done(MENU, "Cochez au moins une partie du repas", "err");
  const { menu } = await read();
  // Keep only picked dishes that belong to an included course; none picked means all of them.
  const dishIds = fd
    .getAll("dishIds")
    .map(String)
    .filter((d) => menu.some((m) => m.id === d && courses.includes(m.course)));
  const data = { name, description: s(fd, "description"), priceCents: price!, courses, dishIds, available: fd.get("available") === "on" };
  let added = false;
  await write((db) => {
    const f = db.formulas.find((x) => x.id === id);
    if (f) Object.assign(f, data);
    else {
      db.formulas.push({ id: newId(), ...data });
      added = true;
    }
  });
  done(MENU, added ? "Formule ajoutée" : "Formule mise à jour");
}

export async function deleteFormula(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  await write((db) => void (db.formulas = db.formulas.filter((f) => f.id !== id)));
  done(MENU, "Formule supprimée");
}

/* Pré-commandes */

export async function setPreorderStatus(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const status = s(fd, "status");
  if (status !== "confirmée" && status !== "servie" && status !== "annulée") return;
  await write((db) => {
    const o = db.preorders.find((x) => x.id === id);
    if (o) o.status = status;
  });
  revalidatePath("/organisateur", "layout");
}

/* Tombola */

const RAFFLE = "/organisateur/tombola";

export async function saveRaffle(fd: FormData) {
  await requireAdmin();
  const price = cents(s(fd, "price"));
  const first = Number(s(fd, "firstTicket"));
  const last = Number(s(fd, "lastTicket"));
  const max = Number(s(fd, "maxPerOrder"));
  const draw = s(fd, "drawTime");
  if (price === null || price === 0) done(RAFFLE, "Prix du ticket invalide, par exemple 10", "err");
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || last - first >= 5000)
    done(RAFFLE, "Numéros invalides : le dernier doit suivre le premier, par exemple 101 et 200", "err");
  if (!Number.isInteger(max) || max < 1 || max > 100) done(RAFFLE, "Maximum par réservation invalide, entre 1 et 100", "err");
  if (draw && !/^\d{2}:\d{2}$/.test(draw)) done(RAFFLE, "Heure du tirage invalide", "err");
  const error = await write((db) => {
    // Numbers already handed out must stay inside the range.
    const outside = [...takenNumbers(db.ticketOrders)].filter((n) => n < first || n > last);
    if (outside.length) return `Les numéros ${outside.slice(0, 5).join(", ")} sont déjà réservés : gardez-les dans la plage`;
    db.raffle = {
      open: fd.get("open") === "on",
      priceCents: price!,
      firstTicket: first,
      lastTicket: last,
      maxPerOrder: max,
      drawTime: draw,
      paymentNote: s(fd, "paymentNote") || db.raffle.paymentNote,
      payOnline: fd.get("payOnline") === "on",
    };
    return null;
  });
  if (error) done(RAFFLE, error, "err");
  done(RAFFLE, "Tombola enregistrée");
}

export async function saveLots(fd: FormData) {
  await requireAdmin();
  const ids = fd.getAll("id").map(String);
  const rows = ids
    .map((id, i) => ({
      id: id || newId(),
      title: String(fd.getAll("title")[i] ?? "").trim(),
      description: String(fd.getAll("description")[i] ?? "").trim(),
    }))
    .filter((l) => l.title);
  const dropped = await write((db) => {
    // Photos are set on their own forms: keep each lot's photo, and let go of those of removed lots.
    const photo = new Map(db.lots.map((l) => [l.id, l.image]));
    const kept = new Set(rows.map((r) => r.id));
    const gone = db.lots.filter((l) => !kept.has(l.id) && l.image).map((l) => l.image);
    db.lots = rows.map((r) => ({ ...r, image: photo.get(r.id) ?? "" }));
    return gone;
  });
  await Promise.all(dropped.map((src) => removeUpload(src)));
  done(RAFFLE, "Lots enregistrés");
}

export async function saveLotPhoto(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const { lots } = await read();
  const lot = lots.find((l) => l.id === id);
  if (!lot) done(RAFFLE, "Ce lot n'existe plus", "err");
  const image = await nextPhoto(fd, lot!.image, RAFFLE);
  await write((db) => {
    const l = db.lots.find((x) => x.id === id);
    if (l) l.image = image;
  });
  done(RAFFLE, image ? "Photo enregistrée" : "Photo retirée");
}

export async function setTicketStatus(fd: FormData) {
  await requireAdmin();
  const id = s(fd, "id");
  const status = s(fd, "status");
  if (status !== "réservée" && status !== "payée" && status !== "annulée") return;
  const error = await write((db) => {
    const o = db.ticketOrders.find((x) => x.id === id);
    if (!o) return null;
    // Card payments are settled by Stripe: an order paid by card can only be cancelled (then refunded
    // from Stripe) and brought back; one still being paid is left to Stripe.
    if (o.payment === "carte") {
      if (o.status === "en attente") return "Paiement par carte en cours : Stripe le valide ou l'annule tout seul";
      if (status === "réservée" || (status === "payée" && !o.paidAt)) return "Une réservation par carte ne se règle pas sur place";
    }
    // Bringing a cancelled order back only works if its numbers are still free.
    if (o.status === "annulée" && status !== "annulée") {
      const taken = takenNumbers(db.ticketOrders);
      if (o.numbers.some((n) => taken.has(n))) return "Ces numéros ont été repris par une autre réservation";
    }
    o.status = status;
    return null;
  });
  if (error) done(RAFFLE, error, "err");
  revalidatePath("/organisateur", "layout");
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
  venueName: z.string(),
  street: z.string(),
  city: z.string(),
  access: z.string(),
  parking: z.string(),
  contactEmail: z.string().email(),
  contactPhone: z.string(),
  capacity: z.coerce.number().int().min(1).max(100000),
});

export async function saveEvent(fd: FormData) {
  await requireAdmin();
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]));
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) done("/organisateur/evenement", "Vérifiez les champs : format invalide", "err");
  const rest = parsed.data!;
  await write((db) => {
    db.event = { ...db.event, ...rest, transport: lines(String(fd.get("transport") ?? "")) };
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

/* Remise à zéro */

/** Empties the chosen lists before opening, once the organizer has typed VIDER. Everything else stays. */
export async function resetData(fd: FormData) {
  await requireAdmin();
  const back = "/organisateur/evenement";
  if (s(fd, "confirm").toUpperCase() !== "VIDER") done(back, "Tapez VIDER pour confirmer la remise à zéro", "err");
  const lists = { registrations: fd.get("registrations") === "on", preorders: fd.get("preorders") === "on", ticketOrders: fd.get("ticketOrders") === "on" };
  if (!Object.values(lists).some(Boolean)) done(back, "Cochez au moins une liste à vider", "err");
  const blocked = await write((db) => {
    // A card payment under way would be taken with no order left to give it its tickets.
    if (lists.ticketOrders && db.ticketOrders.some((o) => o.status === "en attente" && !lapsed(o)))
      return "Un paiement par carte est en cours : réessayez dans une demi-heure";
    if (lists.registrations) db.registrations = [];
    if (lists.preorders) db.preorders = [];
    if (lists.ticketOrders) db.ticketOrders = [];
    return "";
  });
  if (blocked) done(back, blocked, "err");
  done(back, "Données vidées");
}
