import test from "node:test";
import assert from "node:assert/strict";
import { syncCustomer, type SyncDeps } from "./stripe";

const sub = (o: { status: string; price?: string; user?: string }) =>
  ({ id: "sub_1", status: o.status, created: 1, metadata: o.user ? { user_id: o.user } : {}, items: { data: [{ price: { id: o.price ?? "price_pro" } }] } }) as never;

function setup(subs: unknown[], over: Partial<SyncDeps> = {}) {
  const calls = { rows: [] as Record<string, string>[], keys: [] as string[], alerts: [] as string[] };
  const deps: SyncDeps = {
    listSubscriptions: async () => subs as never,
    customerUserId: async () => undefined,
    upsert: async (r) => (calls.rows.push(r), { error: null }),
    revokeKeys: async (u) => void calls.keys.push(u),
    revokeAlerts: async (u) => void calls.alerts.push(u),
    ...over,
  };
  return { deps, calls };
}

process.env.STRIPE_API_PRICE_ID = "price_api";

test("active API-price subscription upserts plan api and keeps keys", async () => {
  const { deps, calls } = setup([sub({ status: "active", price: "price_api", user: "u1" })]);
  assert.equal(await syncCustomer("cus_1", deps), 200);
  assert.equal(calls.rows[0].plan, "api");
  assert.equal(calls.rows[0].user_id, "u1");
  assert.deepEqual([calls.keys, calls.alerts], [[], []]);
});

test("cancelled subscription revokes keys and alerts", async () => {
  const { deps, calls } = setup([sub({ status: "canceled", user: "u1" })]);
  assert.equal(await syncCustomer("cus_1", deps), 200);
  assert.deepEqual([calls.keys, calls.alerts], [["u1"], ["u1"]]);
});

test("user_id falls back to the customer's metadata", async () => {
  const { deps, calls } = setup([sub({ status: "active" })], { customerUserId: async () => "u2" });
  assert.equal(await syncCustomer("cus_1", deps), 200);
  assert.equal(calls.rows[0].user_id, "u2");
});

test("upsert error returns 500 so Stripe retries", async () => {
  const { deps, calls } = setup([sub({ status: "canceled", user: "u1" })], { upsert: async () => ({ error: new Error("db") }) });
  assert.equal(await syncCustomer("cus_1", deps), 500);
  assert.deepEqual(calls.keys, []);
});

test("cancellation of a deleted account acks instead of retrying; other save errors still retry", async () => {
  const gone = setup([sub({ status: "canceled", user: "u1" })], { upsert: async () => ({ error: { code: "23503" } }) });
  assert.equal(await syncCustomer("cus_1", gone.deps), 200);
  const down = setup([sub({ status: "canceled", user: "u1" })], { upsert: async () => ({ error: { code: "08006" } }) });
  assert.equal(await syncCustomer("cus_1", down.deps), 500);
});
