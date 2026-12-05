import { promises as fs } from "node:fs";
import path from "node:path";
import { UPLOAD_DIR, UPLOAD_NAME } from "@/lib/uploads";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

// Serves the photos organizers upload. Names are random and never reused, so they cache forever.
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!UPLOAD_NAME.test(file)) return new Response("Introuvable", { status: 404 });
  try {
    const body = await fs.readFile(path.join(UPLOAD_DIR, file));
    return new Response(body, {
      headers: {
        "Content-Type": TYPES[file.split(".").pop() as keyof typeof TYPES],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Introuvable", { status: 404 });
  }
}
