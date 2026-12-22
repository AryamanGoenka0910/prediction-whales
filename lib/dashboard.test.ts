import { test } from "node:test";
import assert from "node:assert/strict";
import { activityFeed } from "./dashboard";
import type { Dashboard } from "./signals";

const NOW = 1_000_000;
const trade = (tx: string, hoursAgo: number, usd = 500) => ({
  tx, conditionId: "0xc", outcome: "Yes", side: "BUY" as const, size: usd * 2, price: 0.5, ts: NOW - hoursAgo * 3600, title: "T", eventSlug: null,
});
const move = (tx: string, wallet: string, hoursAgo: number) => ({ ...trade(tx, hoursAgo), wallet, usd: 500, username: "w", market: "crypto" });
const market = (outcome: string) => ({
  conditionId: "0xc", outcome, startPrice: 0.5, since: "", icon: null, data: null, kalshi: null, alert: null,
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
