// Runs the real webhook route and checkout code against an in-memory Stripe and database.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

Object.assign(process.env, {
  SUPABASE_URL: "http://db.test", SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
  STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_test", SIGNALS_API_URL: "http://api.test",
  STRIPE_PRICE_ID: "pro_m", STRIPE_PRICE_ID_YEARLY: "pro_y",
});

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
const db = { subscriptions: [] as Row[], billing_operations: [] as Row[], stripe_events: [] as string[] };
const st = { subs: [] as Row[], sessions: new Map<string, Row>(), byKey: new Map<string, { params: string; result: Row }>(), updates: 0 };
let revoked: string[] = [];
let failNextSave = false;
let saveError: string | null = null; // a Postgres error code for every subscription save
let cancelled: string[] = [];
let beforeApply: (() => void) | null = null;
const user = { id: "11111111-1111-4111-8111-111111111111", email: "a@b.co" };

// Mirrors supabase/migrations/0004_yearly_billing.sql
function applySubscription(a: Row): boolean {
  if (db.stripe_events.includes(a.p_event_id)) return true;
  const row = db.subscriptions.find((r) => r.user_id === a.p_user_id);
  if (row && (row.version !== a.p_version || (row.stripe_customer_id && row.stripe_customer_id !== a.p_customer))) return false;
  const next = { user_id: a.p_user_id, stripe_customer_id: a.p_customer, stripe_subscription_id: a.p_subscription, status: a.p_status, plan: a.p_plan, billing_interval: a.p_interval, version: (row?.version ?? 0) + 1 };
  if (row) Object.assign(row, next); else db.subscriptions.push(next);
  db.stripe_events.push(a.p_event_id);
  return true;
}

globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = new URL(String(input));
  const body = init.body ? JSON.parse(init.body) : null;
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });
  if (url.host === "api.test") { revoked.push(url.pathname); return json({ ok: true }); }
  if (url.pathname.endsWith("/rpc/apply_subscription")) {
    beforeApply?.(); beforeApply = null;
    if (saveError) return json({ message: "failed", code: saveError }, 409);
    return applySubscription(body) ? json(null) : json({ message: "subscription row changed" }, 400);
  }
  const table = db[url.pathname.split("/").pop() as "subscriptions" | "billing_operations"];
  if (init.method === "POST") {
    const keys = url.searchParams.get("on_conflict")!.split(",");
    if (!table.some((r) => keys.every((k) => r[k] === body[k]))) {
      table.push(table === db.subscriptions ? { version: 0, stripe_customer_id: null, ...body } : { session_id: null, done: false, ...body });
    }
    return json(null, 201);
  }
  const rows = table.filter((r) => [...url.searchParams].every(([k, v]) =>
    v.startsWith("eq.") ? String(r[k]) === v.slice(3) : v === "is.null" ? r[k] == null : true));
  if (init.method === "PATCH") {
    if (failNextSave && table === db.billing_operations) { failNextSave = false; return json({ message: "down" }, 500); }
    rows.forEach((r) => Object.assign(r, body));
    return json(null);
  }
  return json(new Headers(init.headers).get("accept")?.includes("object") ? rows[0] : rows);
}) as typeof fetch;

// Imported after the environment is set: the billing flags are read once, at load
const load = async () => {
  const [route, checkout, { stripe }] = await Promise.all([import("../app/api/stripe/webhook/route"), import("./checkout"), import("./stripe")]);
  const s = stripe() as any;
  // Like Stripe: a reused key returns the first result, and is refused with different parameters
  const once = (key: string, params: object, make: () => Row) => {
    const seen = st.byKey.get(key);
    if (seen) { assert.equal(JSON.stringify(params), seen.params, "same key, different parameters"); return seen.result; }
    const result = make();
    st.byKey.set(key, { params: JSON.stringify(params), result });
    return result;
  };
  s.customers.create = async (p: Row, o: Row) => once(o.idempotencyKey, p, () => ({ id: "cus_1", ...p }));
  s.customers.retrieve = async (id: string) => ({ id, metadata: { user_id: user.id } });
  s.subscriptions.list = async () => ({ data: structuredClone(st.subs) });
  s.subscriptions.retrieve = async (id: string) => st.subs.find((x) => x.id === id);
  s.subscriptions.update = async (id: string, p: Row, o: Row) => once(o.idempotencyKey, p, () => { st.updates++; return { id }; });
  s.subscriptions.cancel = async (id: string) => { cancelled.push(id); st.subs.find((x) => x.id === id)!.status = "canceled"; };
  s.billingPortal.sessions.create = async () => ({ url: "https://portal" });
  s.checkout.sessions.create = async (p: Row, o: Row) => once(o.idempotencyKey, p, () => {
    const id = `cs_${st.sessions.size + 1}`;
    const session = { ...p, id, url: `https://checkout/${id}`, status: "open", line_items: { data: [{ price: { id: p.line_items[0].price }, quantity: 1 }] } };
    st.sessions.set(id, session);
    return session;
  });
  s.checkout.sessions.list = async (p: Row) => ({ data: [...st.sessions.values()].filter((x) => x.customer === p.customer && x.status === p.status) });
  s.checkout.sessions.expire = async (id: string) => { st.sessions.get(id)!.status = "expired"; };
  s.checkout.sessions.retrieve = async (id: string) => st.sessions.get(id);
  return { POST: route.POST, ...checkout, s };
};

const sub = (status: string, price = "pro_m", id = "sub_1") => ({
  id, status, created: 1, items: { data: [{ id: "si_1", price: { id: price, recurring: { interval: price.endsWith("_y") ? "year" : "month" } } }] },
});

async function send(type: string, object: Row, id = `evt_${randomUUID()}`) {
  const { POST, s } = await load();
  const payload = JSON.stringify({ id, object: "event", type, data: { object } });
  const header = s.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" });
  return (await POST(new Request("http://site/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } }))).status;
}
const subEvent = (id?: string) => send("customer.subscription.updated", { id: "sub_1", customer: "cus_1" }, id);

beforeEach(() => {
  Object.assign(db, { subscriptions: [], billing_operations: [], stripe_events: [] });
  Object.assign(st, { subs: [], sessions: new Map(), byKey: new Map(), updates: 0 });
  revoked = []; failNextSave = false; beforeApply = null; saveError = null; cancelled = [];
});

test("checkout: yearly price through Managed Payments; a repeated request returns the same session", async () => {
  const { startPlan } = await load();
  const key = randomUUID();
  const url = await startPlan(user, "year", key);
  assert.equal(await startPlan(user, "year", key), url);
  assert.equal(st.sessions.size, 1);
  const s = st.sessions.get("cs_1")!;
  assert.deepEqual([s.line_items.data[0].price.id, s.managed_payments, s.mode, s.customer], ["pro_y", { enabled: true }, "subscription", "cus_1"]);
});

test("checkout: a retry after the save failed reuses the session Stripe already made", async () => {
  const { startPlan } = await load();
  const key = randomUUID();
  failNextSave = true;
  await assert.rejects(startPlan(user, "month", key));
  assert.equal(await startPlan(user, "month", key), "https://checkout/cs_1");
  assert.equal(st.sessions.size, 1);
});

test("checkout: a retry after payment returns that purchase, never a second checkout", async () => {
  const { startPlan, operationOutcome } = await load();
  const key = randomUUID();
  await startPlan(user, "year", key);
  const op = db.billing_operations[0];
  assert.equal((await operationOutcome(op.id, user.id))?.state, "open");
  Object.assign(st.sessions.get("cs_1")!, { status: "complete", subscription: sub("active", "pro_y") });
  st.subs = [sub("active", "pro_y")];
  assert.equal(await startPlan(user, "year", key), `/account?checkout=${op.id}`);
  assert.equal(st.sessions.size, 1);
  assert.equal((await operationOutcome(op.id, user.id))?.state, "confirmed");
  assert.equal(await operationOutcome(op.id, "someone-else"), null);
});

test("checkout: starting again in another tab closes the first, so only one can be paid", async () => {
  const { startPlan } = await load();
  await startPlan(user, "month", randomUUID());
  assert.equal(await startPlan(user, "year", randomUUID()), "https://checkout/cs_2");
  assert.deepEqual([...st.sessions.values()].map((s) => s.status), ["expired", "open"]);
});

test("existing subscribers change plan once, and are never sent to a second checkout", async () => {
  const { startPlan, operationOutcome } = await load();
  st.subs = [sub("active", "pro_m")];
  const key = randomUUID();
  const status = await startPlan(user, "year", key);
  assert.equal(await startPlan(user, "year", key), status);
  assert.deepEqual([st.updates, st.sessions.size], [1, 0]);
  const id = db.billing_operations[0].id;
  st.subs[0] = { ...sub("active", "pro_m"), pending_update: {}, latest_invoice: { hosted_invoice_url: "https://pay" } } as never;
  assert.deepEqual(await operationOutcome(id, user.id), { state: "action", url: "https://pay" }); // declined: not reported as done
  st.subs = [sub("active", "pro_y")];
  assert.equal((await operationOutcome(id, user.id))?.state, "confirmed");
  assert.equal(await startPlan(user, "month", randomUUID()), "/account"); // no downgrade here
  for (const status of ["past_due", "unpaid", "paused"]) {
    st.subs = [sub(status)];
    assert.equal(await startPlan(user, "year", randomUUID()), "https://portal", status);
  }
});

test("countries: no new checkout where Stripe doesn't file the tax, but subscribers there can still switch", async () => {
  const { startPlan } = await load();
  assert.equal(await startPlan(user, "year", randomUUID(), "BR"), "/pricing");
  assert.equal(st.sessions.size, 0);
  assert.equal(await startPlan(user, "year", randomUUID(), "DE"), "https://checkout/cs_1");
  st.subs = [sub("active", "pro_m")];
  assert.match(await startPlan(user, "year", randomUUID(), "BR"), /^\/account\?checkout=/);
});

test("webhook: checkout.session.completed before our save attaches the session and grants the plan", async () => {
  const { startPlan } = await load();
  failNextSave = true;
  await assert.rejects(startPlan(user, "year", randomUUID()));
  st.subs = [sub("active", "pro_y")];
  assert.equal(await send("checkout.session.completed", { id: "cs_1" }), 200);
  assert.equal(db.billing_operations[0].session_id, "cs_1");
  const row = db.subscriptions[0];
  assert.deepEqual([row.status, row.plan, row.billing_interval], ["active", "pro", "year"]);
  assert.deepEqual(revoked, []);
});

test("webhook: a session that doesn't match its operation is rejected; unsigned requests too", async () => {
  const { startPlan, POST } = await load();
  await startPlan(user, "year", randomUUID());
  st.sessions.get("cs_1")!.line_items.data[0].price.id = "pro_m";
  assert.equal(await send("checkout.session.completed", { id: "cs_1" }), 400);
  assert.equal(db.stripe_events.length, 0);
  assert.equal((await POST(new Request("http://site", { method: "POST", body: "{}" }))).status, 400);
});

test("webhook: duplicates write once, but still revoke in case the first attempt failed there", async () => {
  st.subs = [sub("canceled")];
  assert.equal(await subEvent("evt_1"), 200);
  assert.equal(await subEvent("evt_1"), 200);
  assert.equal(db.subscriptions[0].version, 1);
  assert.deepEqual(revoked, ["/api/alerts", "/api/alerts"]);
});

test("webhook: an older event after a newer one can't bring back old state", async () => {
  st.subs = [sub("canceled")];
  assert.equal(await subEvent("evt_newer"), 200);
  assert.equal(await subEvent("evt_older"), 200);
  assert.equal(db.subscriptions[0].status, "canceled");
});

test("webhook: when another event saves mid-flight, Stripe is read again", async () => {
  db.subscriptions.push({ user_id: user.id, stripe_customer_id: "cus_1", status: "incomplete", version: 0 });
  st.subs = [sub("active")];
  beforeApply = () => { st.subs = [sub("canceled")]; Object.assign(db.subscriptions[0], { status: "canceled", version: 1 }); };
  assert.equal(await subEvent(), 200);
  assert.equal(db.subscriptions[0].status, "canceled");
});

test("webhook: a different customer claiming a saved user is rejected", async () => {
  db.subscriptions.push({ user_id: user.id, stripe_customer_id: "cus_real", status: "active", version: 3 });
  st.subs = [sub("canceled")];
  assert.equal(await subEvent(), 400);
  assert.equal(db.subscriptions[0].status, "active");
});

test("webhook: cancelling a deleted account's subscription is accepted, not retried; other save errors still retry", async () => {
  st.subs = [sub("canceled")];
  saveError = "23503";
  assert.equal(await subEvent(), 200);
  assert.deepEqual(cancelled, []);
  st.subs = [sub("active")]; // paid in another tab while the account was being deleted
  assert.equal(await subEvent(), 200);
  assert.deepEqual(cancelled, ["sub_1"]);
  saveError = "08006";
  assert.equal(await subEvent(), 500);
});

test("deleting an account closes open checkouts, then cancels what is still running", async () => {
  const { startPlan, stopBilling } = await load();
  await stopBilling(user.id); // never bought anything: nothing to do
  await startPlan(user, "year", randomUUID());
  st.subs = [sub("canceled", "pro_m", "sub_old"), sub("past_due", "pro_m", "sub_live")];
  await stopBilling(user.id);
  assert.equal(st.sessions.get("cs_1")!.status, "expired");
  assert.deepEqual(st.subs.map((s) => [s.id, s.status]), [["sub_old", "canceled"], ["sub_live", "canceled"]]);
  assert.deepEqual(cancelled, ["sub_live"]);
});
