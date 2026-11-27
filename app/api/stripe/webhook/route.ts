import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/plan";
import { billingEnabled, pickSubscription, planOf, stripe } from "@/lib/stripe";
import { api } from "@/lib/signals";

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
    // checkout tags the subscription; one made in the Stripe dashboard only has the customer's tag
    let userId = subs.find((s) => s.metadata?.user_id)?.metadata.user_id;
    if (!userId) {
      const c = await stripe().customers.retrieve(customerId);
      userId = c.deleted ? undefined : c.metadata?.user_id;
      if (!userId) console.error(`[stripe] customer ${customerId} has no user_id; subscription not saved`);
    }
    const best = pickSubscription(subs);
    if (userId && best) {
      const plan = planOf(subs);
      const { error } = await supabaseAdmin().from("subscriptions").upsert({
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: best.id,
        status: best.status,
        plan,
        updated_at: new Date().toISOString(),
      });
      if (error) return new Response("could not save", { status: 500 }); // Stripe retries on 5xx
      // Off the API plan (cancelled, unpaid, or moved back to Pro): their keys stop working now.
      // A failure returns 5xx so Stripe retries rather than leaving a non-payer with live keys.
      // Same for Pro's Telegram alerts once they are no longer paying (their follows are kept for if they return).
      const paying = ["active", "trialing"].includes(best.status);
      try {
        if (plan !== "api") await api(`/api/keys?${new URLSearchParams({ userId })}`, undefined, "DELETE");
        if (!paying) await api(`/api/alerts?${new URLSearchParams({ userId })}`, undefined, "DELETE");
      } catch {
        return new Response("could not revoke API keys or alerts", { status: 500 });
      }
    }
  }

  return Response.json({ received: true });
}
