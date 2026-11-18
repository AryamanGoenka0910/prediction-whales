import Stripe from "stripe";
import { authEnabled } from "./plan";

export const billingEnabled =
  authEnabled && !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.SUPABASE_SERVICE_ROLE_KEY);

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
