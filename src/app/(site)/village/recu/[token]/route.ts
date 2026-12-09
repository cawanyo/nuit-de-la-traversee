import { read } from "@/lib/db";
import { receiptPdf } from "@/lib/pdf";

// The pre-order receipt PDF. The token is a long random secret given only to the person who ordered.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return new Response("Introuvable", { status: 404 });
  const { preorders, event, caterer } = await read();
  const order = preorders.find((o) => o.token === token && o.status !== "annulée");
  if (!order) return new Response("Introuvable", { status: 404 });
  const pdf = await receiptPdf(order, event, caterer);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="precommande-${order.id.toUpperCase()}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
