import { test } from "node:test";
import assert from "node:assert/strict";
import { planOf } from "./stripe";

const sub = (status: string, price: string) => ({ status, items: { data: [{ price: { id: price } }] } });

test("planOf: API only while a live subscription carries the API price", () => {
  process.env.STRIPE_API_PRICE_ID = "price_api"; // read on each call
  assert.equal(planOf([sub("active", "price_api")]), "api");
  assert.equal(planOf([sub("trialing", "price_api")]), "api");
  assert.equal(planOf([sub("active", "price_pro")]), "pro");
  assert.equal(planOf([sub("canceled", "price_api"), sub("active", "price_pro")]), "pro"); // cancelled API, still Pro
  assert.equal(planOf([sub("past_due", "price_api")]), "pro");                              // unpaid: keys go
  assert.equal(planOf([sub("active", "price_pro"), sub("active", "price_api")]), "api");    // leftover Pro can't hide API
  assert.equal(planOf([]), "pro");
});
