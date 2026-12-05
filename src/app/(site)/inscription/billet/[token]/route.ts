import { read } from "@/lib/db";
import { registrationNumber, registrationPdf } from "@/lib/pdf";

// The registration PDF. The token is a long random secret given only to the person who registered.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return new Response("Introuvable", { status: 404 });
  const { registrations, event } = await read();
  const reg = registrations.find((r) => r.token === token && r.status === "confirmée");
  if (!reg) return new Response("Introuvable", { status: 404 });
  const pdf = await registrationPdf(reg, event);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="inscription-${registrationNumber(reg)}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
