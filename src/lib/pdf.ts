import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { formatLongDate, formatTime } from "./format";
import type { EventInfo, RaffleOrder, Registration } from "./types";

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

/** One A5 page per raffle ticket: the number large, the buyer, and a QR code of the number. */
export async function ticketsPdf(order: RaffleOrder, event: EventInfo): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Tickets de tombola - ${event.name}`);
  doc.setAuthor(event.name);
  doc.setLanguage("fr-FR");
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const date = formatLongDate(event.date);
  const total = order.ticketNumbers.length;

  order.ticketNumbers.forEach((num, i) => {
    const page = doc.addPage(A5);
    const W = page.getWidth();
    page.drawRectangle({ x: 0, y: 589.28, width: W, height: 6, color: TERRACOTTA });

    let y = 536;
    centered(page, event.name, y, serif, 28);
    y -= 26;
    centered(page, `Tombola · tirage à ${formatTime(event.drawTime)}`, y, sans, 10.5, MUTED);
    y -= 16;
    centered(page, `${date.charAt(0).toUpperCase()}${date.slice(1)}`, y, sans, 10.5, MUTED);

    y -= 30;
    page.drawLine({ start: { x: 56, y }, end: { x: W - 56, y }, thickness: 0.75, color: LINE });

    y -= 92;
    centered(page, String(num), y, serif, 88, TERRACOTTA);
    y -= 28;
    centered(page, total > 1 ? `Ticket ${i + 1} sur ${total}` : "Ticket", y, sans, 10.5, MUTED);
    y -= 28;
    centered(page, order.name, y, serif, 18);

    const size = 130;
    const top = y - 22;
    drawQr(page, `NDLT-T-${num}`, (W - size) / 2, top, size);

    y = top - size - 30;
    centered(page, `Commande ${order.id.toUpperCase()}`, y, sans, 9.5, MUTED);
    y -= 15;
    centered(page, "Gardez ce ticket jusqu'au tirage.", y, sans, 9.5, MUTED);
  });

  return doc.save();
}
