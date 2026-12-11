import { redirect } from "next/navigation";
import { read } from "@/lib/db";
import { abandonCheckout } from "@/lib/payments";

// Stripe sends the buyer here when they leave the payment page: the held numbers are freed at once.
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (/^[A-Za-z0-9_-]{20,}$/.test(token)) {
    const order = (await read()).ticketOrders.find((o) => o.token === token);
    if (order) await abandonCheckout(order);
  }
  redirect("/tombola?paiement=annule#tickets");
}
