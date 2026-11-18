import Stripe from "stripe";
import { authEnabled } from "./plan";

export const billingEnabled =
  authEnabled && !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID && process.env.SUPABASE_SERVICE_ROLE_KEY);

let client: Stripe | null = null;
export const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));
