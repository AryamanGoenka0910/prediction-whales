import type { Signal } from "./signals";

// Hand-rolled: Intl compact notation differs between Node and browsers ("$39.0K" vs "$39K"), which breaks hydration
export function compact(n: number): string {
  const a = Math.abs(n);
  const [div, unit] = a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
  const v = a / div;
  return `${n < 0 ? "-" : ""}${unit === "" || v >= 100 ? v.toFixed(0) : v.toFixed(1)}${unit}`;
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
export const day = (d?: string | null) => (d && !Number.isNaN(Date.parse(d)) ? dayFmt.format(new Date(d)) : "—");
export const label = (market: string) => market.charAt(0).toUpperCase() + market.slice(1);

// ─── Derived row ──────────────────────────────────────────────────────────────

export function derive(s: Signal) {
  const shares = s.traders.reduce((a, t) => a + t.size, 0);
  const entry = shares ? s.traders.reduce((a, t) => a + t.avgPrice * t.size, 0) / shares : 0;
  return {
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
