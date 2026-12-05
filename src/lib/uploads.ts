import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
// Vercel refuses request bodies over 4.5 MB; the organizer form shrinks photos well under this first.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** With Vercel Blob connected, photos go there; otherwise into data/uploads. */
const blobStorage = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export const UPLOAD_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Reads the real file type from its first bytes, never from the name the browser sent. */
function sniff(b: Uint8Array): "jpg" | "png" | "webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export type UploadResult = { src: string } | { error: string } | null;

/** Saves an uploaded photo. Returns null when no file was chosen. */
export async function saveUpload(value: FormDataEntryValue | null): Promise<UploadResult> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > MAX_UPLOAD_BYTES) return { error: "La photo dépasse 4 Mo" };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) return { error: "Format de photo non reconnu : JPEG, PNG ou WebP" };
  const name = `${randomUUID()}.${ext}`;
  if (blobStorage()) {
    const blob = await put(`photos/${name}`, Buffer.from(bytes), { access: "public", contentType: TYPES[ext] });
    return { src: blob.url };
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes);
  return { src: `/media/${name}` };
}

/** Deletes a photo that was uploaded through the organizer area; bundled photos are left alone. */
export async function removeUpload(src: string | undefined) {
  if (src && blobStorage() && /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(src)) {
    await del(src).catch((err) => console.error("[blob] suppression impossible", err));
    return;
  }
  const name = src?.startsWith("/media/") ? src.slice(7) : "";
  if (!UPLOAD_NAME.test(name)) return;
  await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
}
