import { test } from "node:test";
import assert from "node:assert/strict";
import { mayResetPassword } from "./reset";

test("a new password needs an emailed link from the last hour", () => {
  const now = Date.parse("2026-12-23T12:00:00Z"), emailed = [{ method: "recovery", timestamp: Date.parse("2026-12-23T11:30:00Z") / 1000 }];
  assert.equal(mayResetPassword(emailed, "2026-12-23T11:01:00Z", now), true);
  assert.equal(mayResetPassword(emailed, "2026-12-23T11:30:00.900Z", now), true); // the session's time has no fractions
  // signed in with a sign-up code, then asked for a reset without opening its email
  assert.equal(mayResetPassword([{ method: "otp", timestamp: Date.parse("2026-12-23T11:30:00Z") / 1000 }], "2026-12-23T11:59:00Z", now), false);
  assert.equal(mayResetPassword(emailed, "2026-12-23T11:00:00Z", now), false);
  assert.equal(mayResetPassword(emailed, undefined, now), false);
  assert.equal(mayResetPassword([{ method: "password" }], "2026-12-23T11:59:00Z", now), false); // signed in, but not by the link
  assert.equal(mayResetPassword(undefined, "2026-12-23T11:59:00Z", now), false);
});
