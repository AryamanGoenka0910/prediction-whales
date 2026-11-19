"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { LeaderRow } from "@/lib/signals";
import { compact, label } from "@/lib/format";
import { Avatar, traderName } from "../ui";
import { useQueryState } from "../use-query-state";
import { CATEGORIES, SORTS } from "./options";

type Row = LeaderRow & { signals: number };
type Key = "rank" | "pnl" | "vol" | "edge" | "accuracy" | "score" | "signals";

// Full dollars for the headline number, like an account statement
const dollars = (n: number) => `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const short = (n: number) => `${n < 0 ? "-" : ""}$${compact(Math.abs(n))}`;
const edgeOf = (r: Row) => (r.vol > 0 ? r.pnl / r.vol : null);
// cents under $1; dollars above (cheap longshots that won can return many times the volume)
const perDollar = (e: number) =>
  Math.abs(e) < 1 ? `${e < 0 ? "-" : ""}${Math.abs(e * 100).toFixed(1)}¢` : `${e < 0 ? "-" : ""}$${Math.abs(e).toFixed(2)}`;

const COLUMNS: { key: Key; text: string; hint: string; className?: string }[] = [
  { key: "vol",      text: "Volume",         hint: "Dollar value traded in the period" },
  { key: "edge",     text: "Profit per $1",  hint: "Profit divided by volume: how much each dollar traded made", className: "hidden md:table-cell" },
  { key: "accuracy", text: "Win %",          hint: "Share of recent closed positions that made money. Only for traders we have scored." },
  { key: "score",    text: "Quality",        hint: "Our 0–1 score: recent win rate, win size vs loss size, category focus", className: "hidden lg:table-cell" },
  { key: "signals",  text: "Live signals",   hint: "Live signals this trader is part of", className: "hidden sm:table-cell" },
  { key: "pnl",      text: "Profit",         hint: "Profit and loss in the period" },
];

function SortIcon({ state }: { state: "asc" | "desc" | null }) {
  return (
    <svg aria-hidden viewBox="0 0 10 14" className={`ml-1 inline size-2.5 ${state ? "text-fg" : "text-dim/60"}`}>
      <path d="M5 1 9 5H1z" fill="currentColor" opacity={state === "desc" ? 0.35 : 1} />
      <path d="M5 13 1 9h8z" fill="currentColor" opacity={state === "asc" ? 0.35 : 1} />
    </svg>
  );
}

function Chip({ value, tone }: { value: string; tone: "up" | "down" | "flat" }) {
  const cls = tone === "up" ? "bg-yes/15 text-yes" : tone === "down" ? "bg-no/15 text-no" : "bg-raised text-dim";
  return <span className={`inline-block rounded px-2 py-0.5 font-mono text-[13px] font-medium tabular-nums ${cls}`}>{value}</span>;
}

// A select that changes a server-side filter by navigating
function NavSelect({ text, value, options, onPick }: { text: string; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-dim">{text}</span>
      <select
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className="h-10 min-w-40 cursor-pointer rounded-md border border-line bg-panel px-3 text-sm"
      >
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}

export function LeaderboardTable({ rows, category, sort, period }: { rows: Row[]; category: string; sort: string; period: string }) {
  const router = useRouter();
  const [query, setQuery] = useQueryState("q", "");
  const [onlySignals, setOnlySignals] = useQueryState("live", "0", ["0", "1"]);
  const [key, setKey] = useQueryState("col", "rank", ["rank", "pnl", "vol", "edge", "accuracy", "score", "signals"]);
  const [dir, setDir] = useQueryState("dir", "asc", ["asc", "desc"]);
  const go = (over: Record<string, string>) => router.push(`/leaderboard?${new URLSearchParams({ period, category, sort, ...over })}`);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const val = (r: Row): number | null =>
      key === "edge" ? edgeOf(r) : key === "rank" ? r.rank : (r[key as Exclude<Key, "edge" | "rank">] as number | null);
    return rows
      .filter((r) => (!q || traderName(r.userName, r.proxyWallet).toLowerCase().includes(q) || r.proxyWallet.includes(q)) && (onlySignals === "0" || r.signals > 0))
      .sort((a, b) => {
        const x = val(a), y = val(b);
        if (x == null) return y == null ? 0 : 1; // unknown values always last
        if (y == null) return -1;
        return dir === "asc" ? x - y : y - x;
      });
  }, [rows, query, onlySignals, key, dir]);
  const maxPnl = Math.max(1, ...rows.map((r) => Math.abs(r.pnl))); // bars scale to the period's #1, filters don't rescale them

  const header = (c: { key: Key; text: string; hint: string; className?: string }, align = "text-right") => {
    const active = key === c.key;
    return (
      <th key={c.key} scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"} className={`px-3 py-3 font-medium ${align} ${c.className ?? ""}`}>
        <button
          type="button"
          title={c.hint}
          onClick={() => {
            // numbers start biggest-first; rank starts at #1
            const next = active ? (dir === "asc" ? "desc" : "asc") : c.key === "rank" ? "asc" : "desc";
            setKey(c.key);
            setDir(next);
          }}
          className={`cursor-pointer whitespace-nowrap transition-colors duration-150 hover:text-fg ${active ? "text-fg" : ""}`}
        >
          {c.text}
          <SortIcon state={active ? (dir as "asc" | "desc") : null} />
        </button>
      </th>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <NavSelect text="Category" value={category} options={CATEGORIES} onPick={(v) => go({ category: v })} />
        <NavSelect text="Ranked by" value={sort} options={SORTS} onPick={(v) => go({ sort: v })} />
        <label className="flex h-10 cursor-pointer items-center gap-2.5 text-sm">
          <button
            type="button"
            role="switch"
            aria-checked={onlySignals === "1"}
            onClick={() => setOnlySignals(onlySignals === "1" ? "0" : "1")}
            className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors duration-150 ${onlySignals === "1" ? "bg-brand" : "bg-raised ring-1 ring-line"}`}
          >
            <span className={`absolute top-0.5 size-4 rounded-full transition-transform duration-150 ${onlySignals === "1" ? "translate-x-4.5 bg-white" : "translate-x-0.5 bg-dim"}`} />
          </button>
          In live signals only
        </label>
        <label className="relative ml-auto block">
          <span className="sr-only">Search traders</span>
          <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim">
            <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trader or wallet"
            className="h-10 w-64 rounded-md border border-line bg-panel pl-9 pr-3 text-sm placeholder:text-dim"
          />
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[15px]">
          <thead>
            <tr className="border-b border-line text-sm text-dim">
              {header({ key: "rank", text: "#", hint: "Polymarket's rank for this period and category" }, "w-16 text-right")}
              <th scope="col" className="px-3 py-3 text-left font-medium">Trader</th>
              {COLUMNS.slice(0, -1).map((c) => header(c))}
              <th scope="col" className="hidden px-3 py-3 text-left font-medium lg:table-cell">Profit vs #1</th>
              {header(COLUMNS[COLUMNS.length - 1])}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={COLUMNS.length + 3} className="px-3 py-12 text-center text-dim">No traders match.</td></tr>
            )}
            {shown.map((r) => {
              const edge = edgeOf(r);
              return (
                <tr key={r.proxyWallet} className="border-b border-line/70 transition-colors duration-150 hover:bg-panel">
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums text-dim">{r.rank}</td>
                  <td className="px-3 py-3.5">
                    <Link href={`/whales/${r.proxyWallet}`} className="flex items-center gap-3">
                      <Avatar wallet={r.proxyWallet} image={r.profileImage} size={34} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold hover:underline">{traderName(r.userName, r.proxyWallet)}</span>
                        {r.xUsername && <span className="block text-xs text-dim">@{r.xUsername}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono tabular-nums">{short(r.vol)}</td>
                  <td className="hidden px-3 py-3.5 text-right font-mono tabular-nums md:table-cell">
                    {edge == null ? <span className="text-dim">—</span> : perDollar(edge)}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    {r.accuracy == null ? <span className="text-dim">—</span> : <Chip value={`${(r.accuracy * 100).toFixed(1)}%`} tone={r.accuracy >= 0.5 ? "up" : "down"} />}
                  </td>
                  <td className="hidden px-3 py-3.5 text-right font-mono tabular-nums lg:table-cell">
                    {r.score == null ? <span className="text-dim">—</span> : r.score.toFixed(2)}
                  </td>
                  <td className="hidden px-3 py-3.5 text-right font-mono tabular-nums sm:table-cell">
                    {r.signals > 0 ? r.signals : <span className="text-dim">—</span>}
                  </td>
                  <td className="hidden w-[16%] px-3 py-3.5 lg:table-cell">
                    <div aria-hidden className="h-2 rounded-full bg-raised">
                      <div
                        className={`h-2 rounded-full ${r.pnl >= 0 ? "bg-yes" : "bg-no"}`}
                        style={{ width: `${Math.max(2, (Math.abs(r.pnl) / maxPnl) * 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <Chip value={dollars(r.pnl)} tone={r.pnl > 0 ? "up" : r.pnl < 0 ? "down" : "flat"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-dim">
        {shown.length} of {rows.length} traders · {label(category)} · ranked by {sort === "pnl" ? "profit" : "volume"}. Win % and quality appear for
        traders our pipeline has scored.
      </p>
    </div>
  );
}
