"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import type { Signal } from "@/lib/signals";
import { cents, compact, day, derive, label, pct, toCsv, usd, type Row } from "@/lib/format";
import { Sparkline } from "./charts";
import { BadgeList, CsvButton, Select, Side, UpsellBanner, traderName } from "./ui";
import { downloadCsv, useQueryState } from "./use-query-state";

type SortKey = "score" | "curPrice" | "move" | "whales" | "value" | "ends";
const SORT_KEYS: readonly SortKey[] = ["score", "curPrice", "move", "whales", "value", "ends"];
const COLUMNS: { key: SortKey; label: string; hint: string; className?: string }[] = [
  { key: "curPrice", label: "Price",       hint: "Current price of this side; payout per $1 if it wins" },
  { key: "move",     label: "Whale entry", hint: "Size-weighted average entry of the whales, and the move since" },
  { key: "whales",   label: "Whales",      hint: "Top-ranked traders holding this side, and their average win rate" },
  { key: "value",    label: "Whale $",     hint: "Current value of the whales' combined position" },
  { key: "score",    label: "Conviction",  hint: "Sum of the whales' quality scores" },
  { key: "ends",     label: "Ends",        hint: "Market end date", className: "hidden lg:table-cell" },
];

// ─── Small pieces ─────────────────────────────────────────────────────────────

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  return (
    <div aria-hidden className="mt-1 h-1 w-full rounded-full bg-raised">
      <div className={`h-1 rounded-full ${className}`} style={{ width: `${max ? Math.max(4, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

function Stat({ name, value, sub }: { name: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-dim">{name}</div>
      <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums">{value}</div>
      <div className="truncate text-xs text-dim">{sub}</div>
    </div>
  );
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden viewBox="0 0 16 16" className={`size-4 shrink-0 text-dim transition-transform duration-150 ${open ? "rotate-90" : ""}`}>
    <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const External = () => (
  <svg aria-hidden viewBox="0 0 16 16" className="size-3.5">
    <path d="M6.5 3.5h-3v9h9v-3M9 3.5h3.5V7M12.5 3.5 7.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ─── Expanded row: who is in the trade ────────────────────────────────────────

function Traders({ row }: { row: Row }) {
  const traders = [...row.traders].sort((a, b) => b.size * row.curPrice - a.size * row.curPrice);
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs uppercase tracking-wide text-dim">
          <th scope="col" className="py-1.5 pr-3 font-medium">Trader</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Rank</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Month PnL</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Win rate</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Quality</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Entry</th>
          <th scope="col" className="px-3 py-1.5 text-right font-medium">Shares</th>
          <th scope="col" className="py-1.5 pl-3 text-right font-medium">Position</th>
        </tr>
      </thead>
      <tbody className="font-mono tabular-nums">
        {traders.map((t) => {
          return (
            <tr key={t.wallet} className="border-t border-line/60">
              <td className="py-1.5 pr-3 font-sans">
                <Link href={`/whales/${t.wallet}`} className="text-accent underline-offset-2 hover:underline">
                  {traderName(t.username, t.wallet)}
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right text-dim">#{t.rank}</td>
              <td className={`px-3 py-1.5 text-right ${t.pnl >= 0 ? "text-yes" : "text-no"}`}>{usd(t.pnl)}</td>
              <td className="px-3 py-1.5 text-right">{t.accuracy.toFixed(0)}%</td>
              <td className="px-3 py-1.5 text-right">{t.compositeScore != null ? t.compositeScore.toFixed(2) : "—"}</td>
              <td className="px-3 py-1.5 text-right">{cents(t.avgPrice)}</td>
              <td className="px-3 py-1.5 text-right">{compact(t.size)}</td>
              <td className="py-1.5 pl-3 text-right">{usd(t.size * row.curPrice)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function SignalsTable({ signals, minutesAgo, pro, hidden }: {
  signals: Signal[]; minutesAgo: number | null; pro: boolean; hidden: number;
}) {
  const [market, setMarket] = useQueryState("market", "all");
  const [query, setQuery] = useQueryState("q", "");
  const [side, setSide] = useQueryState("side", "all", ["all", "Yes", "No"]);
  const [minWhales, setMinWhales] = useQueryState("whales", "3", ["3", "4", "5", "6"]);
  const [minValue, setMinValue] = useQueryState("whaleUsd", "0", ["0", "10000", "50000", "100000"]);
  const [endsWithin, setEndsWithin] = useQueryState("ends", "any", ["any", "7", "30", "90"]);
  const [badge, setBadge] = useQueryState("badge", "any", ["any", "new", "adding", "exiting", "discount"]);
  const [sortParam, setSortKey] = useQueryState("sort", "score", SORT_KEYS);
  const sortKey = sortParam as SortKey;
  const [dir, setDir] = useQueryState("dir", "desc", ["desc", "asc"]);
  const sort = { key: sortKey, desc: dir === "desc" };
  const [open, setOpen] = useState<string | null>(null);

  const pool = useMemo(() => signals.map(derive), [signals]);
  const markets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of pool) counts.set(r.market, (counts.get(r.market) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [pool]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pool
      .filter(
        (r) =>
          (market === "all" || r.market === market) &&
          (!q || r.title.toLowerCase().includes(q)) &&
          (side === "all" || r.outcome === side) &&
          r.whales >= Number(minWhales) &&
          r.value >= Number(minValue) &&
          (endsWithin === "any" || (r.endsInDays != null && r.endsInDays <= Number(endsWithin))) &&
          (badge === "any" || r.badges.includes(badge as Row["badges"][number]))
      )
      .sort((a, b) => (dir === "desc" ? b[sortKey] - a[sortKey] : a[sortKey] - b[sortKey]));
  }, [pool, market, query, sortKey, dir, side, minWhales, minValue, endsWithin, badge]);

  const maxValue = Math.max(0, ...rows.map((r) => r.value));
  const maxScore = Math.max(0, ...rows.map((r) => r.score));
  const totalValue = rows.reduce((a, r) => a + r.value, 0);
  const wallets = new Set(rows.flatMap((r) => r.traders.map((t) => t.wallet)));
  const top = rows.reduce<Row | null>((best, r) => (!best || r.score > best.score ? r : best), null);
  const biggest = rows.reduce<Row | null>((best, r) => (!best || r.value > best.value ? r : best), null);

  const tab = (key: string, text: string, count: number) => (
    <button
      key={key}
      type="button"
      aria-pressed={market === key}
      onClick={() => setMarket(key)}
      className={`h-10 cursor-pointer whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150 md:h-8 ${
        market === key ? "bg-accent/15 text-accent" : "text-dim hover:bg-raised hover:text-fg"
      }`}
    >
      {text} <span className="font-mono text-xs tabular-nums opacity-75">{count}</span>
    </button>
  );

  const exportCsv = () =>
    downloadCsv(
      "prediction-whales-signals.csv",
      toCsv(
        ["Market", "Side", "Category", "Price", "Whale entry", "Whales", "Whale $", "Conviction", "Ends", "Badges", "Polymarket"],
        rows.map((r) => [r.title, r.outcome, r.market, r.curPrice, r.entry.toFixed(4), r.whales, Math.round(r.value), r.score.toFixed(2), r.endDate, r.badges.join(" "), r.tradeUrl])
      )
    );

  return (
    <div className="space-y-3">
      {!pro && hidden > 0 && (
        <UpsellBanner>
          You&rsquo;re seeing the top {signals.length} signals from at least 4 hours ago. Pro shows all {signals.length + hidden} live signals the moment they form.
        </UpsellBanner>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat name="Signals" value={String(rows.length)} sub={minutesAgo == null ? "No refresh yet" : `Updated ${minutesAgo} min ago`} />
        <Stat name="Whales in play" value={String(wallets.size)} sub="Unique top-ranked traders" />
        <Stat name="Whale capital" value={usd(totalValue)} sub={biggest ? `Largest: ${biggest.title}` : "—"} />
        <Stat name="Top conviction" value={top ? top.score.toFixed(2) : "—"} sub={top ? `${top.outcome} · ${top.title}` : "—"} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-panel px-3 py-2">
        <div role="group" aria-label="Filter by market" className="-mx-1 flex min-w-0 max-w-full gap-1 overflow-x-auto px-1">
          {tab("all", "All", pool.length)}
          {markets.map(([m, n]) => tab(m, label(m), n))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
          <Select label="Side" value={side} onChange={setSide} options={[["all", "Any"], ["Yes", "Yes"], ["No", "No"]]} />
          <Select label="Whales" value={minWhales} onChange={setMinWhales} options={[["3", "3+"], ["4", "4+"], ["5", "5+"], ["6", "6+"]]} />
          <Select label="Whale $" value={minValue} onChange={setMinValue} options={[["0", "Any"], ["10000", "$10K+"], ["50000", "$50K+"], ["100000", "$100K+"]]} />
          <Select label="Ends" value={endsWithin} onChange={setEndsWithin} options={[["any", "Any time"], ["7", "Within 7 days"], ["30", "Within 30 days"], ["90", "Within 90 days"]]} />
          <Select label="Badge" value={badge} onChange={setBadge} options={[["any", "Any"], ["new", "New"], ["adding", "Whales adding"], ["exiting", "Whales exiting"], ["discount", "Below whale entry"]]} />
          <CsvButton pro={pro} onClick={exportCsv} />
          <label className="relative block">
            <span className="sr-only">Search markets</span>
            <svg aria-hidden viewBox="0 0 16 16" className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-dim">
              <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="m10.25 10.25 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search markets"
              className="h-10 w-56 rounded-md border border-line bg-bg pl-8 pr-2 text-sm placeholder:text-dim md:h-8"
            />
          </label>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-dim">
              <th scope="col" className="px-3 py-2 text-left font-medium">Market</th>
              {COLUMNS.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : "none"}
                  className={`px-3 py-2 text-right font-medium ${c.className ?? ""}`}
                >
                  <button
                    type="button"
                    title={c.hint}
                    onClick={() => {
                      const desc = sort.key === c.key ? !sort.desc : true;
                      setSortKey(c.key);
                      setDir(desc ? "desc" : "asc");
                    }}
                    className={`cursor-pointer uppercase tracking-wide transition-colors duration-150 hover:text-fg ${sort.key === c.key ? "text-fg" : ""}`}
                  >
                    {c.label}
                    <span aria-hidden className="ml-1 inline-block w-2">{sort.key === c.key ? (sort.desc ? "↓" : "↑") : ""}</span>
                  </button>
                </th>
              ))}
              <th scope="col" className="px-3 py-2"><span className="sr-only">Trade</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 2} className="px-3 py-10 text-center text-dim">
                  {pool.length === 0
                    ? "No signals yet. They appear after the next refresh."
                    : "No signals match these filters."}
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const isOpen = open === r.key;
              return (
                <Fragment key={r.key}>
                  <tr className={`border-b border-line/60 transition-colors duration-150 hover:bg-raised/60 ${isOpen ? "bg-raised/60" : ""}`}>
                    <td className="max-w-0 w-[38%] px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Hide" : "Show"} the traders in ${r.title}`}
                          onClick={() => setOpen(isOpen ? null : r.key)}
                          className="-m-2 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-raised"
                        >
                          <Chevron open={isOpen} />
                        </button>
                        {r.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element -- icon hosts vary; 28px thumbnails need no optimizer
                          <img src={r.icon} alt="" width={28} height={28} loading="lazy" className="size-7 shrink-0 rounded bg-raised object-cover" />
                        ) : (
                          <span aria-hidden className="size-7 shrink-0 rounded bg-raised" />
                        )}
                        <span className="min-w-0">
                          <Link
                            href={`/markets/${r.conditionId}?outcome=${encodeURIComponent(r.outcome)}`}
                            className="block truncate font-medium underline-offset-2 hover:underline"
                            title={r.title}
                          >
                            {r.title}
                          </Link>
                          <span className="flex items-center gap-2 text-xs text-dim">
                            <Side outcome={r.outcome} />
                            {label(r.market)}
                            {r.flaggedHoursAgo != null && r.firstPrice != null && (
                              <span className="truncate">
                                · flagged {r.flaggedHoursAgo < 1 ? "just now" : r.flaggedHoursAgo < 48 ? `${r.flaggedHoursAgo}h ago` : `${Math.floor(r.flaggedHoursAgo / 24)}d ago`} at {cents(r.firstPrice)}
                              </span>
                            )}
                          </span>
                          <BadgeList badges={r.badges} />
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">
                      <div className="flex items-center justify-end gap-2.5">
                        <Sparkline values={r.priceHistory ?? []} />
                        <div>
                          <div className="font-semibold">{cents(r.curPrice)}</div>
                          <div className="text-xs text-dim">pays {(1 / r.curPrice).toFixed(r.curPrice < 0.5 ? 1 : 2)}x</div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">
                      <div>{cents(r.entry)}</div>
                      <div className={`text-xs ${r.move >= 0 ? "text-yes" : "text-no"}`}>{pct(r.move)} since</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">
                      <div className="font-semibold">{r.whales}</div>
                      <div className="text-xs text-dim">{r.winRate.toFixed(0)}% win</div>
                    </td>
                    <td className="w-[11%] px-3 py-2 text-right font-mono tabular-nums">
                      <div>{usd(r.value)}</div>
                      <Bar value={r.value} max={maxValue} className="bg-accent" />
                    </td>
                    <td className="w-[11%] px-3 py-2 text-right font-mono tabular-nums">
                      <div className="font-semibold">{r.score.toFixed(2)}</div>
                      <Bar value={r.score} max={maxScore} className="bg-yes" />
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-right text-dim lg:table-cell">{day(r.endDate)}</td>
                    <td className="px-3 py-2 text-right">
                      {r.tradeUrl && (
                        <a
                          href={r.tradeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Trade ${r.title} on Polymarket (opens in a new tab)`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-yes px-3 text-sm font-semibold text-bg transition-colors duration-150 hover:bg-yes/85"
                        >
                          Trade <External />
                        </a>
                      )}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b border-line/60 bg-bg/60">
                      <td colSpan={COLUMNS.length + 2} className="px-4 py-3 md:pl-12">
                        <Traders row={r} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
