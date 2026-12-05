import { read } from "@/lib/db";
import { ticketsPdf } from "@/lib/pdf";

// The raffle tickets PDF of a paid order. The token is a long random secret sent only to the buyer.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) return new Response("Introuvable", { status: 404 });
  const { raffleOrders, event } = await read();
  const order = raffleOrders.find((o) => o.token === token && o.status === "payée" && o.ticketNumbers.length > 0);
  if (!order) return new Response("Introuvable", { status: 404 });
  const pdf = await ticketsPdf(order, event);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="tickets-tombola-${order.id.toUpperCase()}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
