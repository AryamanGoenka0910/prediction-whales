import Stripe from "stripe";
import { authEnabled } from "./plan";

export const billingEnabled =
  authEnabled && !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.SUPABASE_SERVICE_ROLE_KEY);

// The API plan: a second monthly price that includes Pro plus API keys
export const apiBillingEnabled = billingEnabled && !!process.env.STRIPE_API_PRICE_ID;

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

// 'api' while any live subscription carries the API price, so a leftover Pro subscription can't hide it
export function planOf(subs: { status: string; items: { data: { price: { id: string } }[] } }[]): "api" | "pro" {
  const apiPrice = process.env.STRIPE_API_PRICE_ID;
  return apiPrice && subs.some((s) => GRANTS_PRO.has(s.status) && s.items.data.some((i) => i.price.id === apiPrice))
    ? "api"
    : "pro";
}

export interface SyncDeps {
  listSubscriptions(customerId: string): Promise<(Stripe.Subscription)[]>;
  customerUserId(customerId: string): Promise<string | undefined>;
  upsert(row: Record<string, string>): Promise<{ error: unknown }>;
  revokeKeys(userId: string): Promise<unknown>;
  revokeAlerts(userId: string): Promise<unknown>;
}

// Stripe → subscriptions table for one customer. Returns the HTTP status for the webhook (500 makes Stripe retry).
export async function syncCustomer(customerId: string, d: SyncDeps): Promise<200 | 500> {
  const subs = await d.listSubscriptions(customerId);
  // checkout tags the subscription; one made in the Stripe dashboard only has the customer's tag
  let userId = subs.find((s) => s.metadata?.user_id)?.metadata.user_id;
  if (!userId) {
    userId = await d.customerUserId(customerId);
    if (!userId) console.error(`[stripe] customer ${customerId} has no user_id; subscription not saved`);
  }
  const best = pickSubscription(subs);
  if (!userId || !best) return 200;
  const plan = planOf(subs);
  const { error } = await d.upsert({
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: best.id,
    status: best.status,
    plan,
    updated_at: new Date().toISOString(),
  });
  // 23503 (foreign key): the user deleted their account, and this is the cancellation that deletion caused
  if (error) return (error as { code?: string }).code === "23503" ? 200 : 500;
  // Off the API plan (cancelled, unpaid, or moved back to Pro): their keys stop working now.
  // A failure returns 5xx so Stripe retries rather than leaving a non-payer with live keys.
  // Same for Pro's Telegram alerts once they are no longer paying (their follows are kept for if they return).
  try {
    if (plan !== "api") await d.revokeKeys(userId);
    if (!GRANTS_PRO.has(best.status)) await d.revokeAlerts(userId);
  } catch {
    return 500;
  }
  return 200;
}
