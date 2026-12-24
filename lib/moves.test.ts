import { test } from "node:test";
import assert from "node:assert/strict";
import { MOVES_SHOWN, defaultFilters, movesHref, readFilters, viewMoves } from "./moves";
import type { Move } from "./signals";

const move = (over: Partial<Move>): Move => ({
  tx: "t", wallet: "0xabc", conditionId: "c", outcome: "Yes", side: "BUY", size: 1, price: 0.5, usd: 2000, ts: 0,
  title: "Rain in Paris", eventSlug: null, username: "ana", market: "weather", minutesAgo: 10, ...over,
});

test("filters: bad or repeated values fall back, and the URL round-trips", () => {
  assert.deepEqual(readFilters({ size: "7", window: ["60", "360"], side: "HOLD" }, true), defaultFilters(true));
  assert.equal(movesHref(defaultFilters(false), false), "/moves");
  const f = { size: "500", window: "360", side: "SELL", category: "weather", q: "a&b" };
  assert.deepEqual(readFilters(Object.fromEntries(new URL(movesHref(f, true), "http://x").searchParams), true), f);
});

test("totals cover every matching move, while only the newest are sent", () => {
  const many = Array.from({ length: MOVES_SHOWN + 5 }, () => move({}));
  const all = [...many, move({ side: "SELL", usd: 9000, username: "bo", wallet: "0xb" }), move({ usd: 600 }), move({ minutesAgo: 2000, market: "crypto" })];
  const v = viewMoves(all, defaultFilters(true));
  assert.equal(v.rows.length, MOVES_SHOWN);
  assert.deepEqual([v.total, v.buys, v.sells, v.bought, v.sold, v.traders], [206, 205, 1, 410_000, 9000, 2]);
  assert.equal(v.biggest?.username, "bo");
  assert.deepEqual([v.markets, v.oldest], [["crypto", "weather"], 2000]); // from all moves, so a filter never hides its own options
  assert.equal(viewMoves(all, { ...defaultFilters(true), q: " BO " }).total, 1);
  assert.equal(viewMoves([], defaultFilters(true)).biggest, null);
});
