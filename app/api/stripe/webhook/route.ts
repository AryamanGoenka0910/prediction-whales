import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/plan";
import { billingEnabled, stripe } from "@/lib/stripe";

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
    // Events can arrive out of order, so read the subscription's current state rather than trusting this event's copy
    const sub = await stripe().subscriptions.retrieve(event.data.object.id);
    const userId = sub.metadata?.user_id;
    if (userId) {
      const { error } = await supabaseAdmin().from("subscriptions").upsert({
        user_id: userId,
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
        stripe_subscription_id: sub.id,
        status: sub.status,
        updated_at: new Date().toISOString(),
      });
      if (error) return new Response("could not save", { status: 500 }); // Stripe retries on 5xx
    }
  }

  return Response.json({ received: true });
}
