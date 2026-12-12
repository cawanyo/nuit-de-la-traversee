import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";

type Attachment = { filename: string; content: Uint8Array; contentType: string };
type Mail = { to: string; subject: string; text: string; html: string; attachments?: Attachment[] };

const FROM = process.env.MAIL_FROM ?? "Nuit de la Traversée <contact@nuitdelatraversee.example>";

/**
 * Sends through SMTP when SMTP_URL is set (e.g. smtps://user:pass@smtp.provider.com:465).
 * Without it, mails are written to data/outbox so the flow can be tested locally.
 */
export async function sendMail(mail: Mail): Promise<{ delivered: boolean }> {
  const url = process.env.SMTP_URL;
  if (url) {
    const attachments = mail.attachments?.map((a) => ({ ...a, content: Buffer.from(a.content) }));
    try {
      await nodemailer.createTransport(url).sendMail({ from: FROM, ...mail, attachments });
      return { delivered: true };
    } catch (err) {
      // A mail server hiccup must not lose the registration or the paid order already saved.
      console.error(`[mail:échec] « ${mail.subject} » pour ${mail.to}`, err);
      return { delivered: false };
    }
  }
  // No mail server configured: keep a copy in data/outbox for testing. On a host without a disk
  // (Vercel) that fails, and the mail is only logged: registrations and orders still go through.
  try {
    const dir = path.join(process.env.DATA_DIR ?? path.join(process.cwd(), "data"), "outbox");
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${mail.to.replace(/[^a-z0-9@.]/gi, "_")}.html`);
    await fs.writeFile(file, `<!-- to: ${mail.to} | subject: ${mail.subject} -->\n${mail.html}`);
    for (const a of mail.attachments ?? []) await fs.writeFile(file.replace(/\.html$/, `-${a.filename}`), a.content);
    console.info(`[mail:outbox] ${mail.subject} → ${mail.to} (${path.relative(process.cwd(), file)})`);
  } catch {
    console.warn(`[mail:non envoyé] SMTP_URL manquant : « ${mail.subject} » pour ${mail.to} n'est pas parti.`);
  }
  return { delivered: false };
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The hall opens at this time; the village of flavours opens earlier, at the event's doorsOpen. */
export const HALL_OPENS = "21:00";

/** Signs every mail sent to guests. */
const SIGNATURE = "L'équipe d'organisation d'ICC Toulouse vous dit à très bientôt !";

/** The pieces a mail is made of, in reading order. */
export type MailPart =
  | { p: string }
  | { place: { date: string; venue: string; address: string } }
  | { times: [string, string][]; lead?: string }
  | { heading: string }
  | { field: [string, string] }
  | { button: [string, string] }
  | { link: [string, string] }
  | { note: string };

const hm = (t: string) => t.replace(":", "h");

/** Date, venue and the two opening times, as every guest mail gives them. */
export function eventParts(e: { date: string; doorsOpen: string; venueName: string; street: string; city: string }): MailPart[] {
  const date = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${e.date}T12:00:00`))
    .replace(/^./, (c) => c.toUpperCase());
  return [
    { place: { date, venue: e.venueName, address: [e.street, e.city].filter(Boolean).join(", ") } },
    {
      lead: "Rendez-vous à :",
      times: [
        [hm(e.doorsOpen), "Ouverture du Village des Saveurs"],
        [hm(HALL_OPENS), "Ouverture des portes"],
      ],
    },
  ];
}

const C = { bg: "#0a0908", card: "#151210", line: "#2a2622", cream: "#f2eadb", body: "#d9cfbf", muted: "#a89f90", gold: "#e6d2a8", terra: "#c9663f" };
const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";

function partHtml(x: MailPart): string {
  if ("p" in x) return `<p style="margin:0 0 16px;font:16px/1.65 ${SANS};color:${C.body}">${esc(x.p)}</p>`;
  if ("place" in x)
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:${C.card};border:1px solid ${C.line};border-left:3px solid ${C.gold}"><tr><td style="padding:18px 20px">
<p style="margin:0 0 6px;font:20px/1.3 ${SERIF};color:${C.cream}">${esc(x.place.date)}</p>
<p style="margin:0;font:15px/1.55 ${SANS};color:${C.body}"><strong style="color:${C.gold};font-weight:600">${esc(x.place.venue)}</strong><br>${esc(x.place.address)}</p>
</td></tr></table>`;
  if ("times" in x)
    return `${x.lead ? `<p style="margin:0 0 8px;font:16px/1.65 ${SANS};color:${C.body}">${esc(x.lead)}</p>` : ""}<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px">${x.times
      .map(([t, l]) => `<tr><td style="padding:4px 16px 4px 0;font:20px/1.3 ${SERIF};color:${C.gold};white-space:nowrap">${esc(t)}</td><td style="padding:4px 0;font:15px/1.4 ${SANS};color:${C.cream}">${esc(l)}</td></tr>`)
      .join("")}</table>`;
  if ("heading" in x)
    return `<p style="margin:28px 0 14px;padding-top:22px;border-top:1px solid ${C.line};font:600 11px/1 ${SANS};letter-spacing:.18em;text-transform:uppercase;color:${C.gold}">${esc(x.heading)}</p>`;
  if ("field" in x)
    return `<p style="margin:0 0 12px;font:15px/1.5 ${SANS};color:${C.muted}">${esc(x.field[0])} : <strong style="font:600 17px/1.5 ${SANS};letter-spacing:.06em;color:${C.cream}">${esc(x.field[1])}</strong></p>`;
  if ("button" in x)
    return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 22px"><tr><td style="background:${C.terra};border-radius:2px"><a href="${esc(x.button[1])}" style="display:inline-block;padding:14px 24px;font:600 14px/1.2 ${SANS};letter-spacing:.04em;color:#fff;text-decoration:none">${esc(x.button[0])}</a></td></tr></table>`;
  if ("link" in x)
    return `<p style="margin:0 0 16px;font:15px/1.6 ${SANS}"><a href="${esc(x.link[1])}" style="color:${C.gold};text-decoration:underline">${esc(x.link[0])}</a></p>`;
  return `<p style="margin:0 0 18px;padding:14px 16px;background:${C.card};border:1px solid ${C.line};font:14px/1.6 ${SANS};color:${C.body}"><strong style="color:${C.gold}">Important :</strong> ${esc(x.note)}</p>`;
}

function partText(x: MailPart): string {
  if ("p" in x) return x.p;
  if ("place" in x) return `${x.place.date}\n${x.place.venue}\n${x.place.address}`;
  if ("times" in x) return [x.lead, ...x.times.map(([t, l]) => `•  ${t} – ${l}`)].filter(Boolean).join("\n");
  if ("heading" in x) return x.heading.toUpperCase();
  if ("field" in x) return `${x.field[0]} : ${x.field[1]}`;
  if ("button" in x) return `${x.button[0]} : ${x.button[1]}`;
  if ("link" in x) return `${x.link[0]} : ${x.link[1]}`;
  return `Important : ${x.note}`;
}

/**
 * A guest mail: a greeting, the parts, then the team's signature.
 * `sign: false` leaves the signature out (mails to the organizers).
 */
export function layoutMail(preview: string, parts: (MailPart | false | null | undefined | "")[], { sign = true } = {}) {
  const list = parts.filter(Boolean) as MailPart[];
  const all = sign ? [...list, { p: SIGNATURE } as MailPart] : list;
  return {
    text: all.map(partText).join("\n\n"),
    html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><title>${esc(preview)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preview)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 26px;border-bottom:1px solid ${C.line}"><p style="margin:0;font:600 11px/1 ${SANS};letter-spacing:.22em;text-transform:uppercase;color:${C.gold}">Nuit de la Traversée</p></td></tr>
<tr><td style="padding:28px 4px 30px">${list.map(partHtml).join("\n")}${sign ? `<p style="margin:26px 0 0;font:italic 18px/1.5 ${SERIF};color:${C.cream}">${esc(SIGNATURE)}</p>` : ""}</td></tr>
<tr><td style="padding:28px 4px 0;border-top:1px solid ${C.line}"><p style="margin:0;font:12px/1.6 ${SANS};color:${C.muted}">Nuit de la Traversée · ICC Toulouse</p></td></tr>
</table></td></tr></table></body></html>`,
  };
}
