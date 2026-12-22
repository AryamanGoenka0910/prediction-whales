import type { Signal } from "./signals";

// Hand-rolled: Intl compact notation differs between Node and browsers ("$39.0K" vs "$39K"), which breaks hydration
export function compact(n: number): string {
  const a = Math.abs(n);
  const units: [number, string][] = [[1, ""], [1e3, "K"], [1e6, "M"], [1e9, "B"]];
  let i = a >= 1e9 ? 3 : a >= 1e6 ? 2 : a >= 1e3 ? 1 : 0;
  const text = (k: number) => { const v = a / units[k][0]; return k === 0 || v >= 100 ? v.toFixed(0) : v.toFixed(1); };
  if (i < 3 && parseFloat(text(i)) >= 1000) i++; // rounds up to the next unit: 999_600 is "1.0M", not "1000K"
  return `${n < 0 ? "-" : ""}${text(i)}${units[i][1]}`;
}
// timeZone fixed so server and browser render the same string
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const usd = (n: number) => `${n < 0 ? "-" : ""}$${compact(Math.abs(n))}`;
export const cents = (p: number) => (p < 0.1 ? `${(p * 100).toFixed(1)}¢` : `${Math.round(p * 100)}¢`);
// rounds first so a tiny loss reads "+0%", never "-0%"
export const pct = (x: number) => {
  const r = Math.round(x * 100);
  return `${r >= 0 ? "+" : ""}${r}%`;
};
export const day = (d?: string | null) => (d && !Number.isNaN(Date.parse(d)) ? dayFmt.format(new Date(d)) : "n/a");
// "5m", "3h", "2d": time since something happened
export const ago = (minutes: number) => {
  const m = Math.max(0, Math.floor(minutes));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
};
export const label = (market: string) => market.charAt(0).toUpperCase() + market.slice(1);

// ─── Derived row ──────────────────────────────────────────────────────────────

export type Badge = "new" | "adding" | "exiting" | "discount";

const NEW_HOURS = 6;
const DISCOUNT = 0.97; // price at least 3% under the whales' average entry

export function badgesFor(s: Signal, value: number, entry: number): Badge[] {
  const flowFloor = Math.max(1000, value * 0.05); // ignore dust: $1K or 5% of the whales' position
  const out: Badge[] = [];
  if (s.flaggedHoursAgo != null && s.flaggedHoursAgo < NEW_HOURS) out.push("new");
  if ((s.tradersDayAgo != null && s.traders.length > s.tradersDayAgo) || (s.whaleBuyUsd24h ?? 0) >= flowFloor) out.push("adding");
  if ((s.whaleSellUsd24h ?? 0) >= flowFloor) out.push("exiting");
  if (entry > 0 && s.curPrice < entry * DISCOUNT) out.push("discount");
  return out;
}

export function derive(s: Signal) {
  const shares = s.traders.reduce((a, t) => a + t.size, 0);
  const entry = shares ? s.traders.reduce((a, t) => a + t.avgPrice * t.size, 0) / shares : 0;
  return {
    badges: badgesFor(s, shares * s.curPrice, entry),
    ...s,
    key: `${s.conditionId}:${s.outcome}`,
    score: s.convictionScore ?? 0,
    whales: s.traders.length,
    value: shares * s.curPrice,
    entry,
    move: entry ? (s.curPrice - entry) / entry : 0,
    winRate: s.traders.reduce((a, t) => a + t.accuracy, 0) / (s.traders.length || 1),
    ends: s.endDate ? Date.parse(s.endDate) || Infinity : Infinity,
  };
}
export type Row = ReturnType<typeof derive>;

// ─── CSV ──────────────────────────────────────────────────────────────────────

// RFC 4180 quoting; a leading = + - @ tab or return is prefixed so spreadsheets don't run it as a formula
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let t = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(t) && typeof v === "string") t = `'${t}`;
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}


// A trader's positions with both legs of one market together (hedges, market makers), first-seen order kept
export function byMarket<T extends { conditionId: string }>(positions: T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const p of positions) (groups.get(p.conditionId) ?? groups.set(p.conditionId, []).get(p.conditionId)!).push(p);
  return [...groups.values()];
}
