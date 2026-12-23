"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { ChartColumn, DollarSign } from "lucide-react";
import type { LeaderRow } from "@/lib/signals";
import { compact, label } from "@/lib/format";
import { Avatar, CATEGORY_ICONS, CATEGORY_TONES, SearchBox, Segmented, StatStrip, Toggle, traderName } from "../ui";
import { Bar } from "../charts";
import { useQueryState } from "../use-query-state";
import { CATEGORIES } from "./options";

type Row = LeaderRow & { signals: number };
type Key = "rank" | "score" | "pnl" | "vol" | "edge" | "win" | "net" | "signals";

const dollars = (n: number) => `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const short = (n: number) => `${n < 0 ? "-" : ""}$${compact(Math.abs(n))}`;
const toneOf = (n: number) => (n > 0 ? "text-yes" : n < 0 ? "text-no" : "");
const edgeOf = (r: Row) => (r.vol > 0 ? r.pnl / r.vol : null);
// cents under $1; dollars above (cheap longshots that won can return many times the volume)
const perDollar = (e: number) =>
  Math.abs(e) < 1 ? `${e < 0 ? "-" : ""}${Math.abs(e * 100).toFixed(1)}¢` : `${e < 0 ? "-" : ""}$${Math.abs(e).toFixed(2)}`;

const value = (r: Row, key: Key): number | null => {
  switch (key) {
    case "rank": return r.rank;
    case "score": return r.score ?? null;
    case "pnl": return r.pnl;
    case "vol": return r.vol;
    case "edge": return edgeOf(r);
    case "win": return r.stats?.winRate ?? null;
    case "net": return r.stats ? r.stats.gains - r.stats.lost : null;
    case "signals": return r.signals;
  }
};

const COLUMNS: { key: Key; text: string; hint: string; className?: string; align?: string }[] = [
  { key: "score",   text: "Score",            hint: "Our 0–1 quality score from accuracy, profit quality and category expertise (see Methodology). Shown for traders our signals have scored.", className: "hidden md:table-cell" },
  { key: "vol",     text: "Volume",           hint: "Dollar value traded in the period", className: "hidden sm:table-cell" },
  { key: "win",     text: "Win %",            hint: "Of their last 50 finished bets (sold or settled), the share that made money. Break-even ones are left out." },
  { key: "net",     text: "Recent wins vs losses", hint: "Money made on winning positions vs lost on losing ones, last 50 finished bets. Sorts by the difference.", className: "hidden lg:table-cell", align: "text-left" },
  { key: "edge",    text: "Profit per $1",    hint: "Period profit divided by volume", className: "hidden xl:table-cell" },
  { key: "signals", text: "Live signals",     hint: "Live signals this trader is part of", className: "hidden sm:table-cell" },
  { key: "pnl",     text: "Profit",           hint: "Profit and loss in the period" },
];

function SortIcon({ state }: { state: "asc" | "desc" | null }) {
  return (
    <svg aria-hidden viewBox="0 0 10 14" className={`ml-1 inline size-2.5 ${state ? "text-fg" : "text-dim/60"}`}>
      <path d="M5 1 9 5H1z" fill="currentColor" opacity={state === "desc" ? 0.35 : 1} />
      <path d="M5 13 1 9h8z" fill="currentColor" opacity={state === "asc" ? 0.35 : 1} />
    </svg>
  );
}

// Green share = money won, red share = money lost, like a statement's credits vs debits
function WinsVsLosses({ gains, lost }: { gains: number; lost: number }) {
  const total = gains + lost;
  if (!total) return <span className="text-dim">n/a</span>;
  return (
    <div className="min-w-44" title={`Won ${short(gains)}, lost ${short(lost)} on recent finished bets`}>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {gains > 0 && <div className="bg-yes" style={{ width: `${(gains / total) * 100}%` }} />}
        {lost > 0 && <div className="bg-no" style={{ width: `${(lost / total) * 100}%` }} />}
      </div>
      <div className="mt-1 flex justify-between font-mono text-xs tabular-nums">
        <span className="text-yes">+{short(gains)}</span>
        <span className="text-no">-{short(lost)}</span>
      </div>
    </div>
  );
}

export function LeaderboardTable({ rows, category, sort, period }: { rows: Row[]; category: string; sort: string; period: string }) {
  const router = useRouter();
  const [query, setQuery] = useQueryState("q", "");
  const [onlySignals, setOnlySignals] = useQueryState("live", "0", ["0", "1"]);
  const [key, setKey] = useQueryState("col", "rank", ["rank", "score", "pnl", "vol", "edge", "win", "net", "signals"]);
  const [dir, setDir] = useQueryState("dir", "asc", ["asc", "desc"]);
  const go = (over: Record<string, string>) => router.push(`/leaderboard?${new URLSearchParams({ period, category, sort, ...over })}`);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((r) => (!q || traderName(r.userName, r.proxyWallet).toLowerCase().includes(q) || r.proxyWallet.includes(q)) && (onlySignals === "0" || r.signals > 0))
      .sort((a, b) => {
        const x = value(a, key as Key), y = value(b, key as Key);
        if (x == null) return y == null ? 0 : 1; // unknown values always last
        if (y == null) return -1;
        return dir === "asc" ? x - y : y - x;
      });
  }, [rows, query, onlySignals, key, dir]);
  const loading = rows.filter((r) => !r.stats).length;
  // the API fetches missing win rates in the background, about 5 traders a second: reload until they are in
  const tries = useRef(0);
  useEffect(() => {
    if (!loading || tries.current >= 10) return; // some may never load
    const t = setTimeout(() => { tries.current++; router.refresh(); }, 6000);
    return () => clearTimeout(t);
  }, [loading, rows, router]);

  const header = (c: { key: Key; text: string; hint: string; className?: string; align?: string }) => {
    const active = key === c.key;
    return (
      <th key={c.key} scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"} className={`px-3 py-2.5 font-medium ${c.align ?? "text-right"} ${c.className ?? ""}`}>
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

  const best = shown.reduce<Row | null>((b, r) => (!b || r.pnl > b.pnl ? r : b), null);
  const profit = shown.reduce((a, r) => a + r.pnl, 0);
  const live = shown.filter((r) => r.signals > 0).length;

  return (
    <div className="space-y-3">
      <StatStrip
        items={[
          { name: "Traders", value: String(shown.length), sub: `${category === "overall" ? "All categories" : label(category)}, ranked by ${sort === "pnl" ? "profit" : "volume"}` },
          { name: "Combined profit", tone: toneOf(profit), value: short(profit), sub: "Everyone in this view, this period" },
          { name: "In live signals", tone: "text-whale", value: String(live), sub: "Traders behind a signal right now" },
          { name: "Top profit", tone: best ? toneOf(best.pnl) : "", value: best ? short(best.pnl) : "n/a", sub: best ? traderName(best.userName, best.proxyWallet) : "n/a" },
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Category"
          value={category}
          onChange={(v) => go({ category: v })}
          options={CATEGORIES.map(([v, text]) => ({ value: v, label: text, icon: CATEGORY_ICONS[v], tone: CATEGORY_TONES[v] }))}
        />
        <Segmented
          label="Ranked by"
          value={sort}
          onChange={(v) => go({ sort: v })}
          options={[{ value: "pnl", label: "Profit", icon: DollarSign }, { value: "volume", label: "Volume", icon: ChartColumn }]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Toggle label="In live signals only" checked={onlySignals === "1"} onChange={(v) => setOnlySignals(v ? "1" : "0")} />
        {loading > 0 && <span className="text-xs text-dim">Loading win rates for {loading} traders. They fill in by themselves.</span>}
        <div className="ml-auto">
          <SearchBox value={query} onChange={setQuery} placeholder="Search trader or wallet" />
        </div>
      </div>

      <div className="relative overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-dim">
              {header({ key: "rank", text: "#", hint: "Polymarket's rank for this period and category", className: "w-12" })}
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Trader</th>
              {COLUMNS.map(header)}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td colSpan={COLUMNS.length + 2} className="px-3 py-12 text-center text-dim">No traders match.</td></tr>
            )}
            {shown.map((r, idx) => {
              const edge = edgeOf(r);
              const win = r.stats?.winRate ?? null;
              return (
                <tr key={r.proxyWallet} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                  <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${r.rank <= 3 ? "font-semibold text-whale" : "text-dim"}`}>{r.rank}</td>
                  <td className="px-3 py-2.5 max-sm:w-full max-sm:max-w-0">
                    <Link href={`/whales/${r.proxyWallet}`} className="flex items-center gap-3">
                      <Avatar wallet={r.proxyWallet} image={r.profileImage} size={34} priority={idx === 0} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold hover:underline sm:max-w-56">{traderName(r.userName, r.proxyWallet)}</span>
                        {r.xUsername && <span className="block text-xs text-dim">@{r.xUsername}</span>}
                      </span>
                    </Link>
                  </td>
                  <td className="hidden w-[9%] px-3 py-2.5 text-right font-mono tabular-nums md:table-cell">
                    {r.score == null ? <span className="font-sans text-dim">n/a</span> : <><div className="font-semibold">{r.score.toFixed(2)}</div><Bar value={r.score} max={1} className="bg-whale" /></>}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{short(r.vol)}</td>
                  <td className="px-3 py-2.5 text-right" title={r.stats ? `${r.stats.wins} won, ${r.stats.losses} lost of ${r.stats.closed} finished` : undefined}>
                    {win == null ? <span className="text-dim">n/a</span> : <span className={`font-mono tabular-nums ${win >= 0.5 ? "text-yes" : "text-no"}`}>{(win * 100).toFixed(1)}%</span>}
                  </td>
                  <td className="hidden px-3 py-2.5 lg:table-cell">
                    {r.stats ? <WinsVsLosses gains={r.stats.gains} lost={r.stats.lost} /> : <span className="text-dim">n/a</span>}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums xl:table-cell">
                    {edge == null ? <span className="text-dim">n/a</span> : perDollar(edge)}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">
                    {r.signals > 0 ? <span className="font-semibold text-whale">{r.signals}</span> : <span className="text-dim">0</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`font-mono font-semibold tabular-nums ${toneOf(r.pnl)}`}><span className="sm:hidden">{short(r.pnl)}</span><span className="max-sm:hidden">{dollars(r.pnl)}</span></span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-dim">
        {shown.length} of {rows.length} traders in {label(category)}, ranked by {sort === "pnl" ? "profit" : "volume"}. Win % and wins vs losses
        come from each trader&rsquo;s last 50 finished bets, sold or settled.
      </p>
    </div>
  );
}
