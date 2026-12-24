// Starting a checkout or plan change, and reporting how it went. Server-only.
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { canSellTo } from "./countries";
import { siteUrl, supabaseAdmin } from "./plan";
import { pickSubscription, priceFor, stripe, type Interval } from "./stripe";

export interface Operation {
  id: string;
  user_id: string;
  request_key: string;
  price: string;
  kind: "checkout" | "change";
  params: object;
  subscription_id: string | null;
  session_id: string | null;
  done: boolean;
}

const LIVE = ["active", "trialing"];

// Supabase returns errors instead of throwing them
async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`database: ${error.message}`);
  return data;
}

// One Stripe customer per user, saved before checkout, so every checkout (two tabs, a double click,
// resubscribing) lands on the same customer and the webhook sees all of that user's subscriptions.
async function customerFor(user: { id: string; email: string | null }): Promise<string> {
  const db = supabaseAdmin();
  await must(db.from("subscriptions").upsert(
    { user_id: user.id, customer_email: user.email, status: "incomplete" },
    { onConflict: "user_id", ignoreDuplicates: true }
  ));
  const read = () => must(db.from("subscriptions").select("stripe_customer_id, customer_email").eq("user_id", user.id).single());
  const row = await read();
  if (row!.stripe_customer_id) return row!.stripe_customer_id;
  const created = await stripe().customers.create(
    { email: row!.customer_email ?? undefined, metadata: { user_id: user.id } },
    { idempotencyKey: `customer-${user.id}` }
  );
  await must(db.from("subscriptions").update({ stripe_customer_id: created.id }).eq("user_id", user.id).is("stripe_customer_id", null));
  return (await read())!.stripe_customer_id;
}

export async function billingPortalUrl(userId: string): Promise<string> {
  const row = await must(supabaseAdmin().from("subscriptions").select("stripe_customer_id").eq("user_id", userId).maybeSingle());
  if (!row?.stripe_customer_id) return "/pricing";
  return (await stripe().billingPortal.sessions.create({ customer: row.stripe_customer_id, return_url: `${siteUrl()}/account` })).url;
}

async function closeCheckouts(customer: string): Promise<void> {
  for (const s of (await stripe().checkout.sessions.list({ customer, status: "open", limit: 100 })).data) await stripe().checkout.sessions.expire(s.id);
}

// Before an account is deleted: cancels its subscriptions now (no refund), and closes checkouts left open in
// another tab first, so nobody can still pay for an account that is gone
export async function stopBilling(userId: string): Promise<void> {
  const row = await must(supabaseAdmin().from("subscriptions").select("stripe_customer_id").eq("user_id", userId).maybeSingle());
  const customer = row?.stripe_customer_id;
  if (!customer) return;
  await closeCheckouts(customer);
  for (const s of (await stripe().subscriptions.list({ customer, status: "all", limit: 100 })).data) {
    if (s.status !== "canceled" && s.status !== "incomplete_expired") await stripe().subscriptions.cancel(s.id);
  }
}

// Returns where to send the browser. The same request key and price always resolve to the same operation.
export async function startPlan(
  user: { id: string; email: string | null }, interval: Interval, requestKey: string, country: string | null = null
): Promise<string> {
  const db = supabaseAdmin();
  const price = priceFor(interval)!;
  const find = (): Promise<Operation | null> =>
    must(db.from("billing_operations").select("*").eq("user_id", user.id).eq("request_key", requestKey).eq("price", price).maybeSingle());

  const existing = await find();
  if (existing) return run(existing);

  const customer = await customerFor(user);
  // A checkout left open in another tab could still be paid on top of this one. Closed before the subscriptions are
  // read, so one paid a moment ago shows up there.
  // shortcut: two tabs submitted within the same second can both stay open; add a per-user lock if that ever happens
  await closeCheckouts(customer);
  // Asked of Stripe, not our table: right after a checkout the webhook may not have landed yet
  const subs = (await stripe().subscriptions.list({ customer, status: "all", limit: 100 })).data;
  // A failed card leaves past_due/unpaid (treated as Free) and still retries, and a paused subscription resumes:
  // a second checkout would charge them twice, so they fix the card or resume in the portal instead
  if (subs.some((s) => ["past_due", "unpaid", "paused"].includes(s.status))) return billingPortalUrl(user.id);

  const best = pickSubscription(subs);
  const current = best && LIVE.includes(best.status) ? best : null;
  const id = randomUUID();
  let operation: Pick<Operation, "kind" | "params" | "subscription_id">;
  if (current) {
    const item = current.items.data[0];
    // The only change offered here is monthly → yearly
    if (interval !== "year" || item.price.recurring?.interval !== "month") return "/account";
    const params: Stripe.SubscriptionUpdateParams = {
      items: [{ id: item.id, price }],
      proration_behavior: "always_invoice",
      payment_behavior: "pending_if_incomplete", // a declined charge leaves the old plan untouched, not past_due
    };
    operation = { kind: "change", params, subscription_id: current.id };
  } else {
    if (!canSellTo(country)) return "/pricing"; // which says why; existing subscribers can still change plan
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      managed_payments: { enabled: true }, // Stripe is the seller of record: it handles sales tax, disputes and receipts
      customer,
      client_reference_id: user.id,
      metadata: { operation_id: id },
      subscription_data: { metadata: { user_id: user.id } },
      allow_promotion_codes: true,
      success_url: `${siteUrl()}/account?checkout=${id}`,
      cancel_url: `${siteUrl()}/pricing`,
    };
    operation = { kind: "checkout", params, subscription_id: null };
  }
  await must(db.from("billing_operations").upsert(
    { id, user_id: user.id, request_key: requestKey, price, ...operation },
    { onConflict: "user_id,request_key,price", ignoreDuplicates: true }
  ));
  return run((await find())!); // a double click may have saved first: both then run the same operation
}

async function run(op: Operation): Promise<string> {
  const db = supabaseAdmin();
  const status = `/account?checkout=${op.id}`;
  if (op.kind === "change") {
    if (!op.done) {
      await stripe().subscriptions.update(op.subscription_id!, op.params, { idempotencyKey: op.id });
      await must(db.from("billing_operations").update({ done: true }).eq("id", op.id));
    }
    return status;
  }
  let session: Stripe.Checkout.Session;
  if (op.session_id) {
    session = await stripe().checkout.sessions.retrieve(op.session_id);
  } else {
    session = await stripe().checkout.sessions.create(op.params, { idempotencyKey: op.id });
    await must(db.from("billing_operations").update({ session_id: session.id }).eq("id", op.id));
  }
  return session.status === "open" ? session.url! : status;
}

export type Outcome = { state: "confirmed" | "processing" | "action" | "open" | "failed"; url?: string | null };

// How an operation stands in Stripe right now. Null when it isn't this user's.
export async function operationOutcome(id: string, userId: string): Promise<Outcome | null> {
  const { data: op } = await supabaseAdmin().from("billing_operations").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!op) return null;

  if (op.kind === "change") {
    const sub = await stripe().subscriptions.retrieve(op.subscription_id, { expand: ["latest_invoice"] });
    if (sub.pending_update) return { state: "action", url: (sub.latest_invoice as Stripe.Invoice | null)?.hosted_invoice_url };
    if (LIVE.includes(sub.status) && sub.items.data.some((i) => i.price.id === op.price)) return { state: "confirmed" };
    return { state: op.done ? "failed" : "processing" };
  }

  if (!op.session_id) return { state: "processing" };
  const session = await stripe().checkout.sessions.retrieve(op.session_id, { expand: ["subscription"] });
  if (session.status === "open") return { state: "open", url: session.url };
  if (session.status === "expired") return { state: "failed" };
  const status = (session.subscription as Stripe.Subscription | null)?.status;
  if (status && LIVE.includes(status)) return { state: "confirmed" };
  return { state: !status || status === "incomplete" ? "processing" : "failed" };
}

// Checks a session named in a webhook against the operation that created it. Null when it isn't one of ours;
// otherwise the HTTP status to answer with, 200 meaning it matches.
export async function verifySession(sessionId: string): Promise<{ status: 200 | 400 | 500; customer: string } | null> {
  const db = supabaseAdmin();
  const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["line_items"] });
  const operationId = session.metadata?.operation_id;
  if (!operationId || !session.customer) return null;
  const customer = typeof session.customer === "string" ? session.customer : session.customer.id;
  const op = await must(db.from("billing_operations").select("*").eq("id", operationId).maybeSingle());
  if (!op) return { status: 500, customer };
  // The price id rather than the total: promotion codes, tax and local currency all change the total
  const items = session.line_items?.data ?? [];
  const matches =
    session.client_reference_id === op.user_id &&
    (!op.session_id || op.session_id === session.id) &&
    items.length === 1 && items[0].price?.id === op.price && items[0].quantity === 1;
  if (!matches) {
    console.error(`[stripe] session ${session.id} does not match operation ${op.id}; rejected`);
    return { status: 400, customer };
  }
  // The webhook can arrive before checkout saved the session id
  if (!op.session_id) await must(db.from("billing_operations").update({ session_id: session.id }).eq("id", op.id));
  return { status: 200, customer };
}
