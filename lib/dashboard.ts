import { FREE_DELAY_HOURS } from "./plan";
import type { Dashboard, TraderTrade } from "./signals";

export const FEED_MIN_USD = 100; // busy traders make many tiny trades that would bury everyone else's
const FEED_ROWS = 30;

const LANE_S = 24 * 3600;

// One trader's last 24 hours as points from 0 (a day ago) to 1 (now). Free gets nothing newer than its delay.
export function tradeLane(trades: Pick<TraderTrade, "side" | "size" | "price" | "ts">[], now: number, pro: boolean) {
  const at = (ts: number) => Math.min(1, 1 - (now - ts) / LANE_S);
  const oldest = Math.min(...trades.map((t) => t.ts));
  // a burst of fills would smear into one blob, so each hour gets at most one dot per side, at its latest trade
  const dots = new Map<string, { at: number; side: "BUY" | "SELL"; usd: number }>();
  for (const t of trades) {
    const x = at(t.ts), usd = t.size * t.price;
    if (x < 0 || usd < FEED_MIN_USD || !(pro || x <= 1 - FREE_DELAY_HOURS / 24)) continue;
    const key = `${t.side}:${Math.floor((now - t.ts) / 3600)}`, dot = dots.get(key);
    dots.set(key, { at: Math.max(x, dot?.at ?? 0), side: t.side, usd: usd + (dot?.usd ?? 0) });
  }
  return {
    // the API sends the latest 50 trades: for a very busy trader the line starts where they do, not at an empty stretch
    from: trades.length >= 50 ? Math.max(0, at(oldest)) : 0,
    dots: [...dots.values()],
  };
}

export type FeedItem = Omit<TraderTrade, "eventSlug"> & { wallet: string; name: string | null; usd: number; fills: number };

// Trades by followed traders plus whale moves on tracked markets, newest first. Free users get them after the
// same delay as the Moves page; `hidden` counts the newer ones.
export function activityFeed(d: Dashboard, pro: boolean) {
  const followed = new Set(d.traders.map((t) => t.wallet));
  const tracked = new Map(d.markets.map((m) => [m.conditionId, m.moves])); // both sides of one market share its moves
  const all: FeedItem[] = [
    ...d.traders.flatMap((t) => (t.data?.trades ?? []).map((x) => ({ ...x, wallet: t.wallet, name: t.data!.name, usd: x.size * x.price, fills: 1 }))),
    // a followed trader's own list above already has their moves
    ...[...tracked.values()].flat().filter((m) => !followed.has(m.wallet.toLowerCase())).map((m) => ({ ...m, name: m.username, fills: 1 })),
  ].filter((x) => x.usd >= FEED_MIN_USD).sort((a, b) => b.ts - a.ts);
  const visible = pro ? all : all.filter((x) => d.now - x.ts >= FREE_DELAY_HOURS * 3600);
  // one order often fills in several pieces: neighbours that match become one row at the average price
  const rows: FeedItem[] = [];
  for (const x of visible) {
    const last = rows.at(-1);
    if (last && last.wallet === x.wallet && last.conditionId === x.conditionId && last.outcome === x.outcome && last.side === x.side) {
      const size = last.size + x.size, usd = last.usd + x.usd;
      rows[rows.length - 1] = { ...last, size, usd, price: usd / size, fills: last.fills + 1 };
    } else rows.push(x);
  }
  // new since the last visit: for Free, that includes trades the delay was still hiding then
  const seenUpTo = d.lastVisit == null ? null : d.lastVisit - (pro ? 0 : FREE_DELAY_HOURS * 3600);
  const recent = seenUpTo == null ? [] : rows.filter((x) => x.ts > seenUpTo);
  return {
    items: rows.slice(0, FEED_ROWS),
    hidden: all.length - visible.length,
    since: seenUpTo == null ? null : {
      seenUpTo,
      trades: recent.length,
      traders: new Set(recent.map((x) => x.wallet.toLowerCase())).size,
      biggest: recent.reduce<FeedItem | null>((a, x) => (a && a.usd >= x.usd ? a : x), null),
      // the API sends each source's latest 50 trades, so a full list of new ones may be cut short
      more: [...d.traders.map((t) => t.data?.trades ?? []), ...tracked.values()].some((l) => l.length >= 50 && l.every((x) => x.ts > seenUpTo)),
    },
  };
}
