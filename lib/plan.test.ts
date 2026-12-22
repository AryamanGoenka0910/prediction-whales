import { test } from "node:test";
import assert from "node:assert/strict";
import { safePath } from "./plan";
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

test("a user keeps Pro while any of their subscriptions is active", () => {
  const sub = (status: string, created: number) => ({ id: `${status}${created}`, status, created });
  assert.equal(pickSubscription([sub("canceled", 3), sub("active", 1)])?.status, "active");     // cancelled a duplicate
  assert.equal(pickSubscription([sub("past_due", 1), sub("canceled", 2)])?.status, "canceled"); // nothing active: newest
  assert.equal(pickSubscription([sub("active", 1), sub("trialing", 2)])?.id, "trialing2");
  assert.equal(pickSubscription([]), null);
});
