import { test } from "node:test";
import assert from "node:assert/strict";
import { authKey, forwardedIp } from "./visitor-ip";

test("only the host's own IP header is trusted, so a bot can't invent addresses", () => {
  const h = new Headers({ "x-forwarded-for": "6.6.6.6", "x-vercel-forwarded-for": "1.1.1.1", "cf-connecting-ip": "2.2.2.2" });
  delete process.env.VERCEL;
  assert.deepEqual(forwardedIp(h), { "sb-forwarded-for": "2.2.2.2" });
  process.env.VERCEL = "1";
  assert.deepEqual(forwardedIp(h), { "sb-forwarded-for": "1.1.1.1" });
  assert.deepEqual(forwardedIp(new Headers({ "x-forwarded-for": "6.6.6.6" })), {});
});

test("legacy service keys are not used for sign-in calls", () => {
  Object.assign(process.env, { SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "eyJlegacy" });
  assert.equal(authKey(), "anon");
  process.env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_x";
  assert.equal(authKey(), "sb_secret_x");
});
