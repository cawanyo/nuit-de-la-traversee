import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { formatLongDate, formatTime } from "./format";
import type { Caterer, EventInfo, Preorder, Raffle, Registration, TicketOrder } from "./types";
import { COURSE_LABEL } from "./menu";
import { siteUrl } from "./site";

const INK = rgb(0.04, 0.035, 0.03);
const MUTED = rgb(0.42, 0.39, 0.35);
const TERRACOTTA = rgb(0.79, 0.4, 0.25);
const LINE = rgb(0.86, 0.82, 0.75);

/** The number printed on the PDF and encoded in its QR code. */
export const registrationNumber = (r: Pick<Registration, "id">) => r.id.toUpperCase();

// The standard PDF fonts only cover Latin-1 style characters: swap the few typographic spaces we use.
const clean = (s: string) => s.replace(/[  ]/g, " ").replace(/[^\x20-\xffŒœ’–—•€]/g, "");

/** Draws a QR code as one vector path (no seams between modules), top-left corner at (x, top). */
function drawQr(page: PDFPage, text: string, x: number, top: number, size: number) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / n;
  let path = "";
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!qr.modules.get(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < n && qr.modules.get(r, c)) c++;
      path += `M${start * cell} ${r * cell}h${(c - start) * cell}v${cell}h${-(c - start) * cell}Z`;
    }
  }
  page.drawSvgPath(path, { x, y: top, color: INK, borderWidth: 0 });
}

const A5: [number, number] = [419.53, 595.28];

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = INK) {
  const t = clean(text);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size, font, color });
}

/** A one-page A5 pass: the evening, the person, a QR code and the registration number. */
export async function registrationPdf(reg: Registration, event: EventInfo): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const number = registrationNumber(reg);
  doc.setTitle(`Inscription ${number} - ${event.name}`);
  doc.setAuthor(event.name);
  doc.setLanguage("fr-FR");

  const page = doc.addPage(A5);
  const W = page.getWidth();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 0, y: 589.28, width: W, height: 6, color: TERRACOTTA });

  let y = 536;
  centered(page, event.name, y, serif, 28);
  y -= 26;
  const date = formatLongDate(event.date);
  centered(page, `${date.charAt(0).toUpperCase()}${date.slice(1)} · portes ${formatTime(event.doorsOpen)}`, y, sans, 10.5, MUTED);
  y -= 16;
  centered(page, [event.venueName, event.city].filter(Boolean).join(", "), y, sans, 10.5, MUTED);

  y -= 30;
  page.drawLine({ start: { x: 56, y }, end: { x: W - 56, y }, thickness: 0.75, color: LINE });

  y -= 40;
  centered(page, `${reg.firstName} ${reg.lastName}`, y, serif, 22);
  y -= 20;
  centered(page, `${reg.guests} personne${reg.guests > 1 ? "s" : ""}`, y, sans, 11, MUTED);

  const top = y - 28;
  const size = 190;
  drawQr(page, `NDLT-${number}`, (W - size) / 2, top, size);

  y = top - size - 34;
  centered(page, `N° ${number}`, y, bold, 17);
  y -= 22;
  centered(page, "À présenter à l'entrée.", y, sans, 9.5, MUTED);

  return doc.save();
}

const euro = (cents: number) => clean(new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100));

/** Splits text into lines that fit `width` at `size`. */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of clean(text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
    else {
      out.push(line);
      line = word;
    }
  }
  if (line) out.push(line);
  return out;
}

/** The pre-order receipt: what was ordered, the total to pay on site, and a QR code of the number. */
export async function receiptPdf(order: Preorder, event: EventInfo, caterer: Caterer): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const number = order.id.toUpperCase();
  doc.setTitle(`Pré-commande ${number} - ${event.name}`);
  doc.setAuthor(event.name);
  doc.setLanguage("fr-FR");
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage(A5);
  const W = page.getWidth();
  const L = 48;
  const R = W - 48;
  const right = (p: PDFPage, text: string, y: number, font: PDFFont, size: number, color = INK) =>
    p.drawText(clean(text), { x: R - font.widthOfTextAtSize(clean(text), size), y, size, font, color });
  let y = 0;
  const room = (needed: number) => {
    if (y - needed > 60) return;
    page = doc.addPage(A5);
    y = 540;
  };

  page.drawRectangle({ x: 0, y: 589.28, width: W, height: 6, color: TERRACOTTA });
  y = 536;
  centered(page, event.name, y, serif, 26);
  y -= 24;
  centered(page, "Reçu de pré-commande", y, sans, 11, TERRACOTTA);
  y -= 16;
  const date = formatLongDate(event.date);
  centered(page, `${caterer.name} · ${date.charAt(0).toUpperCase()}${date.slice(1)}`, y, sans, 9.5, MUTED);

  y -= 26;
  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.75, color: LINE });
  y -= 28;
  page.drawText(clean(order.name), { x: L, y, size: 17, font: serif, color: INK });
  right(page, `N° ${number}`, y, bold, 13);
  y -= 26;

  for (const l of order.lines) {
    const label = l.kind === "dish" ? `${l.quantity} × ${l.name}` : `Formule ${l.name}`;
    const rows = wrap(label, sans, 10.5, R - L - 80);
    room(rows.length * 14 + (l.kind === "formula" ? l.choices.length * 13 : 0) + 10);
    rows.forEach((t, i) => page.drawText(t, { x: L, y: y - i * 14, size: 10.5, font: sans, color: INK }));
    right(page, euro(l.quantity * l.unitCents), y, sans, 10.5);
    y -= rows.length * 14;
    if (l.kind === "formula")
      for (const c of l.choices) {
        page.drawText(clean(`${COURSE_LABEL[c.course]} : ${c.name}`), { x: L + 12, y, size: 9, font: sans, color: MUTED });
        y -= 13;
      }
    y -= 6;
  }

  room(150);
  y -= 2;
  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.75, color: LINE });
  y -= 20;
  page.drawText("Total à régler sur place", { x: L, y, size: 11, font: bold, color: INK });
  right(page, euro(order.totalCents), y, bold, 13);

  y -= 30;
  const size = 96;
  drawQr(page, `NDLT-C-${number}`, L, y, size);
  const note = wrap(caterer.pickupNote || "Présentez ce reçu au stand du traiteur.", sans, 9.5, R - L - size - 20);
  note.forEach((t, i) => page.drawText(t, { x: L + size + 20, y: y - 14 - i * 13, size: 9.5, font: sans, color: MUTED }));
  const change = wrap(`Modifier ou supprimer : ${siteUrl().replace(/^https?:\/\//, "")}/village/commande, avec le numéro ${number}.`, sans, 8.5, R - L - size - 20);
  change.forEach((t, i) => page.drawText(t, { x: L + size + 20, y: y - 14 - (note.length + 1) * 13 - i * 12, size: 8.5, font: sans, color: MUTED }));

  return doc.save();
}

/** The raffle tickets of one order: the numbers set large, what is due and a QR code for the organizers. */
export async function ticketsPdf(order: TicketOrder, event: EventInfo, raffle: Raffle): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const number = order.id.toUpperCase();
  doc.setTitle(`Tickets de tombola ${number} - ${event.name}`);
  doc.setAuthor(event.name);
  doc.setLanguage("fr-FR");
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage(A5);
  const W = page.getWidth();
  const L = 48;
  const R = W - 48;
  const right = (text: string, y: number, font: PDFFont, size: number, color = INK) =>
    page.drawText(clean(text), { x: R - font.widthOfTextAtSize(clean(text), size), y, size, font, color });

  page.drawRectangle({ x: 0, y: 589.28, width: W, height: 6, color: TERRACOTTA });
  let y = 536;
  centered(page, event.name, y, serif, 26);
  y -= 24;
  centered(page, `Tombola · ${order.quantity} ticket${order.quantity > 1 ? "s" : ""}`, y, sans, 11, TERRACOTTA);
  y -= 16;
  const date = formatLongDate(event.date);
  const draw = raffle.drawTime ? ` · tirage à ${formatTime(raffle.drawTime)}` : "";
  centered(page, `${date.charAt(0).toUpperCase()}${date.slice(1)}${draw}`, y, sans, 9.5, MUTED);

  y -= 26;
  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.75, color: LINE });
  y -= 28;
  page.drawText(clean(order.name), { x: L, y, size: 17, font: serif, color: INK });
  right(`N° ${number}`, y, bold, 13);
  y -= 22;
  page.drawText(order.quantity > 1 ? "Vos numéros" : "Votre numéro", { x: L, y, size: 9.5, font: sans, color: MUTED });
  y -= 34;

  // The ticket numbers, in rows of up to five.
  const cols = 5;
  const cellW = (R - L) / cols;
  const size = order.numbers.length > 15 ? 22 : 28;
  order.numbers.forEach((n, i) => {
    const x = L + (i % cols) * cellW;
    const top = y - Math.floor(i / cols) * (size + 14);
    page.drawRectangle({ x: x + 2, y: top - 9, width: cellW - 4, height: size + 8, borderColor: LINE, borderWidth: 0.75 });
    const t = String(n);
    page.drawText(t, { x: x + (cellW - serif.widthOfTextAtSize(t, size)) / 2, y: top - 2, size, font: serif, color: INK });
  });
  y -= Math.ceil(order.numbers.length / cols) * (size + 14) + 10;

  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.75, color: LINE });
  y -= 20;
  const paid = order.status === "payée";
  page.drawText(paid ? (order.payment === "carte" ? "Réglé par carte" : "Réglé") : "À régler sur place", { x: L, y, size: 11, font: bold, color: INK });
  right(euro(order.amountCents), y, bold, 13);

  y -= 30;
  const qr = 96;
  drawQr(page, `NDLT-T-${number}`, L, y, qr);
  const note = wrap(paid ? "Gardez ce PDF jusqu'au tirage : il prouve vos numéros." : raffle.paymentNote, sans, 9.5, R - L - qr - 20);
  note.forEach((t, i) => page.drawText(t, { x: L + qr + 20, y: y - 14 - i * 13, size: 9.5, font: sans, color: MUTED }));
  return doc.save();
}
