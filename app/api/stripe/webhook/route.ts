import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/plan";
import { billingEnabled, pickSubscription, stripe } from "@/lib/stripe";

// Stripe → subscriptions table. Configure the endpoint in Stripe for the three
// customer.subscription.* events below.
export async function POST(req: Request) {
  if (!billingEnabled || !process.env.STRIPE_WEBHOOK_SECRET) {
    return new Response("billing is not configured", { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") ?? "",
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    return new Response("invalid signature", { status: 400 });
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    // Read the customer's current subscriptions rather than this event's copy: events arrive out of order,
    // and the user's status is the best of all their subscriptions, not whichever changed last
    const { customer } = event.data.object;
    const customerId = typeof customer === "string" ? customer : customer.id;
    const subs = (await stripe().subscriptions.list({ customer: customerId, status: "all", limit: 100 })).data;
    const userId = subs.find((s) => s.metadata?.user_id)?.metadata.user_id;
    const best = pickSubscription(subs);
    if (userId && best) {
      const { error } = await supabaseAdmin().from("subscriptions").upsert({
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: best.id,
        status: best.status,
        updated_at: new Date().toISOString(),
      });
      if (error) return new Response("could not save", { status: 500 }); // Stripe retries on 5xx
    }
  }

  return Response.json({ received: true });
}
