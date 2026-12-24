import { test } from "node:test";
import assert from "node:assert/strict";
import { safePath, siteUrl } from "./plan";
import { pickSubscription } from "./stripe";

test("sign-in redirects stay on this site", () => {
  assert.equal(safePath("/account?upgraded=1"), "/account?upgraded=1");
  assert.equal(safePath("/whales/0xabc#top"), "/whales/0xabc#top");
  for (const evil of ["//evil.com", "/\\evil.com", "\\\\evil.com", "https://evil.com/x", "javascript:alert(1)", " //evil.com", "/.//evil.com", "/x/..//evil.com"]) {
    assert.equal(safePath(evil), "/signals", evil);
  }
  assert.equal(safePath(null), "/signals");
  assert.equal(safePath(""), "/signals");
});

test("a live server without SITE_URL fails instead of linking to localhost", () => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { NODE_ENV: env.NODE_ENV, SITE_URL: env.SITE_URL };
  Object.assign(env, { NODE_ENV: "production", SITE_URL: "" });
  assert.throws(siteUrl, /SITE_URL/);
  env.SITE_URL = "https://whales.example/";
  assert.equal(siteUrl(), "https://whales.example");
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete env[k]; else env[k] = v;
});

test("a user keeps Pro while any of their subscriptions is active", () => {
  const sub = (status: string, created: number) => ({ id: `${status}${created}`, status, created });
  assert.equal(pickSubscription([sub("canceled", 3), sub("active", 1)])?.status, "active");     // cancelled a duplicate
  assert.equal(pickSubscription([sub("past_due", 1), sub("canceled", 2)])?.status, "canceled"); // nothing active: newest
  assert.equal(pickSubscription([sub("active", 1), sub("trialing", 2)])?.id, "trialing2");
  assert.equal(pickSubscription([]), null);
});
