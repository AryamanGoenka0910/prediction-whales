import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/plan";
import { billingEnabled, stripe, syncCustomer } from "@/lib/stripe";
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
    const status = await syncCustomer(customerId, {
      listSubscriptions: async (id) => (await stripe().subscriptions.list({ customer: id, status: "all", limit: 100 })).data,
      customerUserId: async (id) => {
        const c = await stripe().customers.retrieve(id);
        return c.deleted ? undefined : c.metadata?.user_id;
      },
      upsert: async (row) => supabaseAdmin().from("subscriptions").upsert(row),
      revokeKeys: (userId) => api(`/api/keys?${new URLSearchParams({ userId })}`, undefined, "DELETE"),
      revokeAlerts: (userId) => api(`/api/alerts?${new URLSearchParams({ userId })}`, undefined, "DELETE"),
    });
    if (status !== 200) return new Response("could not save or revoke", { status });
  }

  return Response.json({ received: true });
}
