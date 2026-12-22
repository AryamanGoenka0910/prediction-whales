import { test } from "node:test";
import assert from "node:assert/strict";
import { badgesFor, byMarket, compact, day, toCsv } from "./format";
import { gateSignals, publicTrackRecord } from "./plan";
import type { Signal } from "./signals";

const sig = (over: Partial<Signal>): Signal => ({
  market: "crypto", conditionId: "c", title: "t", outcome: "Yes", curPrice: 0.5,
  traders: [1, 2, 3].map((i) => ({ rank: i, username: null, wallet: `w${i}`, pnl: 0, accuracy: 50, avgPrice: 0.5, size: 100 })),
  ...over,
});

test("badges", () => {
  assert.deepEqual(badgesFor(sig({ flaggedHoursAgo: 2 }), 150, 0.5), ["new"]);
  assert.deepEqual(badgesFor(sig({ flaggedHoursAgo: 30, tradersDayAgo: 2 }), 150, 0.5), ["adding"]);
  assert.deepEqual(badgesFor(sig({ whaleSellUsd24h: 999 }), 150, 0.5), []);            // under the $1K floor
  assert.deepEqual(badgesFor(sig({ whaleSellUsd24h: 6000 }), 100_000, 0.5), ["exiting"]);
  assert.deepEqual(badgesFor(sig({ whaleSellUsd24h: 4000 }), 100_000, 0.5), []);       // under 5% of $100K
  assert.deepEqual(badgesFor(sig({ curPrice: 0.48 }), 150, 0.5), ["discount"]);        // 4% under entry
  assert.deepEqual(badgesFor(sig({ curPrice: 0.49 }), 150, 0.5), []);                  // 2%: not enough
});

test("csv quotes and defuses formulas", () => {
  assert.equal(toCsv(["a", "b"], [["x,y", '=HYPERLINK("evil")'], [null, 3]]), 'a,b\r\n"x,y","\'=HYPERLINK(""evil"")"\r\n,3');
  assert.equal(toCsv(["a"], [["\t=1+1"]]), "a\r\n'\t=1+1");
});

test("free users get the strongest delayed signals only", () => {
  const all = [
    sig({ conditionId: "fresh", flaggedHoursAgo: 1, convictionScore: 9 }),
    sig({ conditionId: "unknown", flaggedHoursAgo: null, convictionScore: 8 }),
    ...Array.from({ length: 12 }, (_, i) => sig({ conditionId: `old${i}`, flaggedHoursAgo: 5, convictionScore: i })),
  ];
  const free = gateSignals(all, false);
  assert.equal(free.visible.length, 10);
  assert.equal(free.hidden, 4);
  assert.ok(free.visible.every((s) => s.conditionId.startsWith("old")));
  assert.equal(free.visible[0].convictionScore, 11);
  assert.equal(gateSignals(all, true).visible.length, 14);
});

test("compact rounds up into the next unit", () => {
  assert.equal(compact(999_600), "1.0M");
  assert.equal(compact(999_960_000), "1.0B");
  assert.equal(compact(999_400), "999K");
  assert.equal(compact(1500), "1.5K");
  assert.equal(day(null), "n/a");
});

test("free track record hides recent open signals only", () => {
  const now = Date.parse("2026-01-02T00:00:00Z");
  const at = (h: number) => new Date(now - h * 3600_000).toISOString();
  const all = [
    { id: "freshOpen", finalPrice: null, firstAt: at(1) },
    { id: "freshDone", finalPrice: 1, firstAt: at(1) },
    { id: "oldOpen", finalPrice: null, firstAt: at(5) },
  ];
  assert.deepEqual(publicTrackRecord(all, false, now).map((s) => s.id), ["freshDone", "oldOpen"]);
  assert.equal(publicTrackRecord(all, true, now).length, 3);
});

test("byMarket puts both legs of a market together in first-seen order", () => {
  const g = byMarket([{ conditionId: "a", o: "Yes" }, { conditionId: "b", o: "No" }, { conditionId: "a", o: "No" }]);
  assert.deepEqual(g.map((legs) => legs.map((p) => `${p.conditionId}${p.o}`)), [["aYes", "aNo"], ["bNo"]]);
});
