import { read } from "@/lib/db";
import { ticketsPdf } from "@/lib/pdf";

// The raffle tickets PDF. The token is a long random secret given only to the person who reserved.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return new Response("Introuvable", { status: 404 });
  const { ticketOrders, event, raffle } = await read();
  const order = ticketOrders.find((o) => o.token === token && (o.status === "payée" || o.status === "réservée"));
  if (!order) return new Response("Introuvable", { status: 404 });
  const pdf = await ticketsPdf(order, event, raffle);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="tombola-${order.id.toUpperCase()}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
