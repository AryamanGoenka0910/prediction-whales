import { test } from "node:test";
import assert from "node:assert/strict";
import { mayResetPassword } from "./reset";

test("a new password needs an emailed link from the last hour", () => {
  const now = Date.parse("2026-12-23T12:00:00Z"), emailed = [{ method: "recovery", timestamp: 1 }];
  assert.equal(mayResetPassword(emailed, "2026-12-23T11:01:00Z", now), true);
  assert.equal(mayResetPassword(emailed, "2026-12-23T11:00:00Z", now), false);
  assert.equal(mayResetPassword(emailed, undefined, now), false);
  assert.equal(mayResetPassword([{ method: "password" }], "2026-12-23T11:59:00Z", now), false); // signed in, but not by the link
  assert.equal(mayResetPassword(undefined, "2026-12-23T11:59:00Z", now), false);
});
