import Stripe from "stripe";
import { authEnabled } from "./plan";

export const billingEnabled =
  authEnabled && !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.SUPABASE_SERVICE_ROLE_KEY);

export type Interval = "month" | "year";

// Read on each call so tests can set them
export const priceFor = (interval: Interval): string | undefined =>
  interval === "year" ? process.env.STRIPE_PRICE_ID_YEARLY : process.env.STRIPE_PRICE_ID;

export const yearlyEnabled = billingEnabled && !!priceFor("year");

let client: Stripe | null = null;
export const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));

const GRANTS_PRO = new Set(["active", "trialing"]);

// One customer can end up with several subscriptions (two checkout tabs, resubscribing). The user's row
// must reflect the best of them, or cancelling a duplicate would downgrade someone who is still paying.
export function pickSubscription<T extends { status: string; created: number }>(subs: T[]): T | null {
  return (
    subs.filter((s) => GRANTS_PRO.has(s.status)).sort((a, b) => b.created - a.created)[0] ??
    [...subs].sort((a, b) => b.created - a.created)[0] ??
    null
  );
}

export interface SubscriptionRow { user_id: string; stripe_customer_id: string | null; version: number }

export interface SyncDeps {
  rowBy(column: "stripe_customer_id" | "user_id", value: string): Promise<SubscriptionRow | null>;
  listSubscriptions(customerId: string): Promise<Stripe.Subscription[]>;
  customerUserId(customerId: string): Promise<string | undefined>;
  apply(args: Record<string, string | number | null>): Promise<{ error: unknown }>;
  revokeAlerts(userId: string): Promise<unknown>;
  cancel(subscriptionId: string): Promise<unknown>;
}

// Stripe → subscriptions table for one customer. Returns the HTTP status for the webhook (non-2xx makes Stripe retry).
export async function syncCustomer(eventId: string, customerId: string, d: SyncDeps): Promise<200 | 400 | 500> {
  // Checkout sends several events at once: when another one saves first, read Stripe again rather than
  // overwrite its newer result with this older one
  for (let attempt = 0; attempt < 5; attempt++) {
    let row = await d.rowBy("stripe_customer_id", customerId);
    const userId = row?.user_id ?? (await d.customerUserId(customerId));
    if (!userId) {
      console.error(`[stripe] customer ${customerId} has no user_id; subscription not saved`);
      return 200;
    }
    row ??= await d.rowBy("user_id", userId);
    if (row?.stripe_customer_id && row.stripe_customer_id !== customerId) {
      console.error(`[stripe] customer ${customerId} is not the one saved for its user; rejected`);
      return 400;
    }
    const subs = await d.listSubscriptions(customerId); // after the row's version is read, so it is never older
    const best = pickSubscription(subs);
    if (!best) return 200;
    const { error } = await d.apply({
      p_event_id: eventId,
      p_version: row?.version ?? null,
      p_user_id: userId,
      p_customer: customerId,
      p_subscription: best.id,
      p_status: best.status,
      p_plan: "pro",
      p_interval: best.items.data[0]?.price.recurring?.interval ?? null,
    });
    // 23503 (foreign key): the user deleted their account. Usually this is the cancellation that deletion caused, but
    // a checkout paid while it ran is still live: cancel it, or they'd be charged for an account that is gone.
    if ((error as { code?: string } | null)?.code === "23503") {
      try {
        for (const s of subs) {
          if (s.status === "canceled" || s.status === "incomplete_expired") continue;
          await d.cancel(s.id);
          console.error(`[stripe] cancelled ${s.id}: its account was deleted during checkout; consider a refund`);
        }
      } catch {
        return 500; // Stripe retries
      }
      return 200;
    }
    if (error) continue;
    // No longer paying: Pro's Telegram alerts stop now (their follows are kept for if they return).
    // A failure returns 5xx so Stripe retries; that retry is a duplicate event, so duplicates must reach these lines too.
    try {
      if (!GRANTS_PRO.has(best.status)) await d.revokeAlerts(userId);
    } catch {
      return 500;
    }
    return 200;
  }
  return 500;
}
