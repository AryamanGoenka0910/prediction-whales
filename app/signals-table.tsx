"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import type { Signal } from "@/lib/signals";
import { cents, compact, day, derive, label, pct, toCsv, usd, type Row } from "@/lib/format";
import { Sparkline } from "./charts";
import { ArrowDownWideNarrow, Clock, DollarSign, Tag, Users } from "lucide-react";
import { Avatar, BadgeList, CATEGORY_ICONS, CsvButton, SearchBox, Segmented, Select, Side, Stat, UpsellBanner, traderName } from "./ui";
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

const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden viewBox="0 0 16 16" className={`size-4 shrink-0 text-dim motion-safe:transition-transform duration-150 ${open ? "rotate-90" : ""}`}>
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
        <tr className="text-left text-xs text-dim">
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
                <Link href={`/whales/${t.wallet}`} className="flex items-center gap-2 hover:underline">
                  <Avatar wallet={t.wallet} size={22} />
                  {traderName(t.username, t.wallet)}
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right text-dim">#{t.rank}</td>
              <td className={`px-3 py-1.5 text-right ${t.pnl >= 0 ? "text-yes" : "text-no"}`}>{usd(t.pnl)}</td>
              <td className="px-3 py-1.5 text-right">{t.accuracy.toFixed(0)}%</td>
              <td className="px-3 py-1.5 text-right">{t.compositeScore != null ? t.compositeScore.toFixed(2) : "n/a"}</td>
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
        <Stat name="Whale capital" value={usd(totalValue)} sub={biggest ? `Largest: ${biggest.title}` : "n/a"} />
        <Stat name="Top conviction" value={top ? top.score.toFixed(2) : "n/a"} sub={top ? `${top.outcome}, ${top.title}` : "n/a"} />
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Category"
            value={market}
            onChange={setMarket}
            options={[["all", pool.length] as [string, number], ...markets].map(([m, n]) => ({
              value: m, label: m === "all" ? "All" : label(m), icon: CATEGORY_ICONS[m], count: n,
            }))}
          />
          <Segmented
            label="Side"
            value={side}
            onChange={setSide}
            options={[{ value: "all", label: "Any side" }, { value: "Yes", label: "Yes" }, { value: "No", label: "No" }]}
          />
          <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <CsvButton pro={pro} onClick={exportCsv} />
            <SearchBox value={query} onChange={setQuery} placeholder="Search markets" className="w-56" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Select label="Whales" icon={Users} value={minWhales} onChange={setMinWhales} options={[["3", "3 or more"], ["4", "4 or more"], ["5", "5 or more"], ["6", "6 or more"]]} />
          <Select label="Whale $" icon={DollarSign} value={minValue} onChange={setMinValue} options={[["0", "Any size"], ["10000", "$10K+"], ["50000", "$50K+"], ["100000", "$100K+"]]} />
          <Select label="Ends" icon={Clock} value={endsWithin} onChange={setEndsWithin} options={[["any", "Any time"], ["7", "Within 7 days"], ["30", "Within 30 days"], ["90", "Within 90 days"]]} />
          <Select label="Badge" icon={Tag} value={badge} onChange={setBadge} options={[["any", "Any badge"], ["new", "New"], ["adding", "Whales adding"], ["exiting", "Whales exiting"], ["discount", "Below whale entry"]]} />
        </div>
      </div>

      {/* Phones: one card per signal instead of a table that scrolls sideways */}
      <div className="space-y-3 md:hidden">
        <Select
          label="Sort"
          icon={ArrowDownWideNarrow}
          value={sortKey}
          onChange={(v) => { setSortKey(v); setDir(v === "ends" ? "asc" : "desc"); }}
          options={COLUMNS.map((c) => [c.key, c.key === "ends" ? "Ends soonest" : `${c.label}, highest`])}
        />
        {rows.length === 0 && (
          <p className="rounded-lg border border-line bg-panel px-3 py-10 text-center text-sm text-dim">
            {pool.length === 0 ? "No signals yet. They appear after the next refresh." : "No signals match these filters."}
          </p>
        )}
        <ul className="space-y-3">
          {rows.map((r) => {
            const isOpen = open === r.key;
            return (
              <li key={r.key} className="rounded-lg border border-line bg-panel p-3">
                <Link href={`/markets/${r.conditionId}?outcome=${encodeURIComponent(r.outcome)}`} className="flex items-start gap-2.5">
                  {r.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element -- icon hosts vary; small thumbnails need no optimizer
                    <img src={r.icon} alt="" width={32} height={32} loading="lazy" className="size-8 shrink-0 rounded bg-raised object-cover" />
                  ) : (
                    <span aria-hidden className="size-8 shrink-0 rounded bg-raised" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">{r.title}</span>
                    <span className="flex items-center gap-x-2 text-xs text-dim">
                      <Side outcome={r.outcome} />
                      {label(r.market)} · ends {day(r.endDate)}
                    </span>
                  </span>
                </Link>
                <BadgeList badges={r.badges} />
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums">
                  <div>
                    <dt className="text-xs text-dim">Price</dt>
                    <dd className="font-mono font-semibold">{cents(r.curPrice)} <span className="text-xs font-normal text-dim">pays {(1 / r.curPrice).toFixed(r.curPrice < 0.5 ? 1 : 2)}x</span></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-dim">Whale entry</dt>
                    <dd className="font-mono">{cents(r.entry)} <span className={`text-xs ${r.move >= 0 ? "text-yes" : "text-no"}`}>{pct(r.move)}</span></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-dim">Whales</dt>
                    <dd className="font-mono">{r.whales} <span className="text-xs text-dim">{r.winRate.toFixed(0)}% win</span> · {usd(r.value)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-dim">Conviction</dt>
                    <dd className="font-mono font-semibold">{r.score.toFixed(2)}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : r.key)}
                    className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1 rounded-md border border-line text-sm hover:bg-raised"
                  >
                    <Chevron open={isOpen} /> {isOpen ? "Hide" : "Show"} whales
                  </button>
                  {r.tradeUrl && (
                    <a
                      href={r.tradeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Trade ${r.title} on Polymarket (opens in a new tab)`}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-brand text-sm font-semibold text-white hover:bg-brand/85"
                    >
                      Trade <External />
                    </a>
                  )}
                </div>
                {isOpen && (
                  <div className="-mx-3 mt-3 overflow-x-auto border-t border-line px-3 pt-2">
                    <Traders row={r} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Table */}
      <div className="relative hidden overflow-x-auto rounded-lg border border-line bg-panel md:block">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-dim">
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
                    className={`cursor-pointer whitespace-nowrap transition-colors duration-150 hover:text-fg ${sort.key === c.key ? "text-fg" : ""}`}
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
            {rows.map((r, idx) => {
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
                          <img src={r.icon} alt="" width={28} height={28} loading={idx === 0 ? undefined : "lazy"} fetchPriority={idx === 0 ? "high" : undefined} className="size-7 shrink-0 rounded bg-raised object-cover" />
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
                          <span className="flex items-center gap-x-2 text-xs text-dim">
                            <Side outcome={r.outcome} />
                            {label(r.market)}
                            {r.flaggedHoursAgo != null && r.firstPrice != null && (
                              <span className="truncate">
                                flagged {r.flaggedHoursAgo < 1 ? "just now" : r.flaggedHoursAgo < 48 ? `${r.flaggedHoursAgo}h ago` : `${Math.floor(r.flaggedHoursAgo / 24)}d ago`} at {cents(r.firstPrice)}
                              </span>
                            )}
                          </span>
                          <BadgeList badges={r.badges} />
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      <div className="flex items-center justify-end gap-2.5">
                        <Sparkline values={r.priceHistory ?? []} />
                        <div>
                          <div className="font-mono font-semibold">{cents(r.curPrice)}</div>
                          <div className="text-xs text-dim">pays <span className="font-mono">{(1 / r.curPrice).toFixed(r.curPrice < 0.5 ? 1 : 2)}</span>x</div>
                          {r.kalshi && (
                            <a
                              href={r.kalshi.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-xs text-dim underline-offset-2 hover:text-fg hover:underline"
                              title={r.kalshi.quality === "exact"
                                ? "The same bet on Kalshi"
                                : "A similar Kalshi market: the deadline or price source differs slightly"}
                            >
                              Kalshi {r.kalshi.quality === "close" && "≈"}<span className="font-mono">{cents(r.kalshi.price)}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      <div className="font-mono">{cents(r.entry)}</div>
                      <div className={`text-xs ${r.move >= 0 ? "text-yes" : "text-no"}`}><span className="font-mono">{pct(r.move)}</span> since</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                      <div className="font-mono font-semibold">{r.whales}</div>
                      <div className="text-xs text-dim"><span className="font-mono">{r.winRate.toFixed(0)}%</span> win</div>
                    </td>
                    <td className="w-[11%] px-3 py-2 text-right font-mono tabular-nums">
                      <div>{usd(r.value)}</div>
                      <Bar value={r.value} max={maxValue} className="bg-dim/60" />
                    </td>
                    <td className="w-[11%] px-3 py-2 text-right font-mono tabular-nums">
                      <div className="font-semibold">{r.score.toFixed(2)}</div>
                      <Bar value={r.score} max={maxScore} className="bg-accent" />
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-2 text-right text-dim lg:table-cell">{day(r.endDate)}</td>
                    <td className="px-3 py-2 text-right">
                      {r.tradeUrl && (
                        <a
                          href={r.tradeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Trade ${r.title} on Polymarket (opens in a new tab)`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85"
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
