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

export function layoutMail(title: string, lines: string[]) {
  const link = (l: string) => l.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#e6d2a8">${u}</a>`);
  const body = lines.map((l) => `<p style="margin:0 0 14px">${link(esc(l))}</p>`).join("");
  return {
    text: [title, "", ...lines].join("\n"),
    html: `<!doctype html><html lang="fr"><body style="margin:0;background:#0a0908;color:#f2eadb;font-family:Georgia,serif">
<div style="max-width:560px;margin:0 auto;padding:40px 28px">
<h1 style="font-weight:400;font-size:30px;line-height:1.15;margin:0 0 24px;color:#f2eadb">${esc(title)}</h1>
<div style="font-size:17px;line-height:1.6;color:#d9cfbf">${body}</div>
<p style="font-size:14px;line-height:1.5;color:#a89f90;margin-top:36px;border-top:1px solid #2a2622;padding-top:18px">Nuit de la Traversée · 31 décembre, soirée gospel</p>
</div></body></html>`,
  };
}
