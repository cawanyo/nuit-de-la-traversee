import { cancelPending, markTicketsPaid, stripeConfigured, verifyWebhook } from "@/lib/payments";

/*
 * Stripe calls this after a Checkout payment. In the Stripe dashboard, add an endpoint at
 * <site>/api/stripe/webhook with the events checkout.session.completed,
 * checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and
 * checkout.session.expired, then set its signing secret as STRIPE_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  if (!stripeConfigured() || !process.env.STRIPE_WEBHOOK_SECRET) return new Response("Paiement non configuré", { status: 404 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", { status: 400 });
  let event;
  try {
    event = verifyWebhook(await req.text(), signature);
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      const id = session.metadata?.ticketOrder;
      if (id && session.payment_status === "paid") await markTicketsPaid(id);
      break;
    }
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const id = event.data.object.metadata?.ticketOrder;
      if (id) await cancelPending(id);
      break;
    }
  }
  return Response.json({ received: true });
}
