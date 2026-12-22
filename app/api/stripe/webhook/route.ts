import type Stripe from "stripe";
import { verifySession } from "@/lib/checkout";
import { supabaseAdmin } from "@/lib/plan";
import { billingEnabled, stripe, syncCustomer } from "@/lib/stripe";
import { api } from "@/lib/signals";

// Stripe → subscriptions table. Configure the endpoint in Stripe for the
// checkout.session.* and customer.subscription.* events below.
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

  let customerId: string;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed": {
      const checked = await verifySession(event.data.object.id);
      if (!checked) return Response.json({ received: true });
      if (checked.status !== 200) return new Response("session does not match", { status: checked.status });
      customerId = checked.customer;
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const { customer } = event.data.object;
      customerId = typeof customer === "string" ? customer : customer.id;
      break;
    }
    default:
      return Response.json({ received: true });
  }

  // Read the customer's current subscriptions rather than this event's copy: events arrive out of order,
  // and the user's status is the best of all their subscriptions, not whichever changed last
  const db = supabaseAdmin();
  const status = await syncCustomer(event.id, customerId, {
    rowBy: async (column, value) => {
      const { data, error } = await db.from("subscriptions").select("user_id, stripe_customer_id, version").eq(column, value).maybeSingle();
      if (error) throw new Error(`database: ${error.message}`);
      return data;
    },
    listSubscriptions: async (id) => (await stripe().subscriptions.list({ customer: id, status: "all", limit: 100 })).data,
    customerUserId: async (id) => {
      const c = await stripe().customers.retrieve(id);
      return c.deleted ? undefined : c.metadata?.user_id;
    },
    apply: async (args) => db.rpc("apply_subscription", args),
    revokeKeys: (userId) => api(`/api/keys?${new URLSearchParams({ userId })}`, undefined, "DELETE"),
    revokeAlerts: (userId) => api(`/api/alerts?${new URLSearchParams({ userId })}`, undefined, "DELETE"),
  });
  if (status !== 200) return new Response("could not save or revoke", { status });

  return Response.json({ received: true });
}
