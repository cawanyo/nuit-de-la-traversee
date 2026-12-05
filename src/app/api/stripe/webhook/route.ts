import { cancelPendingOrder, markOrderPaid, paymentsLive, verifyWebhook } from "@/lib/payments";

// Stripe calls this after a Checkout payment. Point the Stripe dashboard webhook to /api/stripe/webhook
// with the events checkout.session.completed, checkout.session.async_payment_succeeded and
// checkout.session.expired, and set STRIPE_WEBHOOK_SECRET.
export async function POST(req: Request) {
  if (!paymentsLive()) return new Response("Payments not configured", { status: 404 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });
  let event;
  try {
    event = verifyWebhook(await req.text(), signature);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId && session.payment_status === "paid") await markOrderPaid(orderId, session.id, { paymentTaken: true });
  }
  if (event.type === "checkout.session.expired") {
    const orderId = event.data.object.metadata?.orderId;
    if (orderId) await cancelPendingOrder(orderId);
  }
  return Response.json({ received: true });
}
