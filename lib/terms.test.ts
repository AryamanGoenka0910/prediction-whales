import { test } from "node:test";
import assert from "node:assert/strict";
import { LEGAL } from "@/app/legal";
import { mustAgree } from "./terms";

test("an account without the current terms is held back everywhere but the terms themselves", () => {
  assert.equal(mustAgree("/dashboard", {}), true);
  assert.equal(mustAgree("/dashboard", undefined), true);
  assert.equal(mustAgree("/pricing", { terms: "an older date" }), true);
  assert.equal(mustAgree("/dashboard", { terms: LEGAL.LAST_UPDATED }), false);
  for (const path of ["/welcome", "/terms", "/privacy", "/auth/callback"]) assert.equal(mustAgree(path, {}), false, path);
  assert.equal(mustAgree("/termsofuse", {}), true);
});
