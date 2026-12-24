import { test } from "node:test";
import assert from "node:assert/strict";
import { activityFeed, tradeLane } from "./dashboard";
import type { Dashboard } from "./signals";

const NOW = 1_000_000;
const trade = (tx: string, hoursAgo: number, usd = 500) => ({
  tx, conditionId: "0xc", outcome: "Yes", side: "BUY" as const, size: usd * 2, price: 0.5, ts: NOW - hoursAgo * 3600, title: "T", eventSlug: null,
});
const move = (tx: string, wallet: string, hoursAgo: number) => ({ ...trade(tx, hoursAgo), wallet, usd: 500, username: "w", market: "crypto" });
const market = (outcome: string) => ({
  conditionId: "0xc", outcome, startPrice: 0.5, since: "", icon: null, data: null, alert: null,
  moves: [move("m1", "0xother", 6), move("t2", "0xA", 5)],
});
const d: Dashboard = {
  now: NOW, lastVisit: null, telegram: { enabled: false, linked: false },
  traders: [
    { wallet: "0xa", score: null, winRate: null, data: { name: "Ann", value: 1, pnl30d: 1, trades: [trade("t1", 1), trade("t2", 5), trade("tiny", 5, 10)] } },
    { wallet: "0xb", score: null, winRate: null, data: null }, // failed to load
  ],
  markets: [market("Yes"), market("No")],
};

test("dashboard feed merges both sources once each, newest first, without tiny trades", () => {
  const { items, hidden } = activityFeed(d, true);
  assert.equal(hidden, 0);
  assert.deepEqual(items.map((x) => [x.wallet, x.usd, x.fills]), [["0xa", 1000, 2], ["0xother", 500, 1]]); // t1 + t2 are one order
});

test("dashboard feed on Free leaves out trades inside the delay and counts them", () => {
  const free = activityFeed(d, false);
  assert.deepEqual([free.items.map((x) => x.tx), free.hidden], [["t2", "m1"], 1]);
});

test("since the last visit: counts new orders; Free counts what the delay was hiding", () => {
  assert.equal(activityFeed(d, true).since, null); // first visit
  const visited = { ...d, lastVisit: NOW - 5.5 * 3600 };
  const pro = activityFeed(visited, true).since!;
  assert.deepEqual([pro.trades, pro.traders, pro.biggest?.usd, pro.more], [1, 1, 1000, false]); // t1 + t2 merged
  assert.equal(activityFeed(visited, false).since!.trades, 2); // t2, and m1 from 6h ago was hidden at the last visit
});

test("tradeLane: the last 24 hours, never the delayed part on Free, starting late for a very busy trader", () => {
  const t = (hoursAgo: number, usd = 1000) => ({ side: "BUY" as const, size: usd * 2, price: 0.5, ts: NOW - hoursAgo * 3600 });
  const trades = [t(1), t(6), t(12, 50), t(30)]; // 12h ago is under the $100 floor, 30h ago is too old
  assert.deepEqual(tradeLane(trades, NOW, true).dots.map((d) => Math.round((1 - d.at) * 24)), [1, 6]);
  assert.deepEqual(tradeLane(trades, NOW, false).dots.map((d) => Math.round((1 - d.at) * 24)), [6]);
  assert.equal(tradeLane(trades, NOW, true).from, 0);
  assert.equal(tradeLane(Array.from({ length: 50 }, (_, i) => t(i * 12 / 49)), NOW, true).from, 0.5);
  assert.deepEqual(tradeLane([t(6.1), t(6.2), { ...t(6.3), side: "SELL" as const }], NOW, true).dots.map((d) => [d.side, d.usd]), [["BUY", 2000], ["SELL", 1000]]);
  assert.deepEqual(tradeLane([], NOW, true), { from: 0, dots: [] });
});
