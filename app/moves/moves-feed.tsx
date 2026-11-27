"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Move } from "@/lib/signals";
import { ago, cents, compact, label, toCsv, usd } from "@/lib/format";
import { Legend, SplitBar } from "../charts";
import { ArrowDownRight, ArrowDownUp, ArrowUpRight } from "lucide-react";
import { Avatar, CATEGORY_ICONS, CsvButton, MarketImage, SearchBox, Segmented, Side, Stat, UpsellBanner, traderName } from "../ui";
import { downloadCsv, useQueryState } from "../use-query-state";

const SHOWN = 200;

export function MovesFeed({ moves, pro, hidden, truncated }: { moves: Move[]; pro: boolean; hidden: number; truncated: boolean }) {
  const [minUsd, setMinUsd] = useQueryState("size", "1000", ["0", "500", "1000", "5000", "10000", "50000"]);
  const [window, setWindow] = useQueryState("window", pro ? "1440" : "10080", ["60", "360", "1440", "10080"]);
  const [side, setSide] = useQueryState("side", "all", ["all", "BUY", "SELL"]);
  const [market, setMarket] = useQueryState("category", "all");
  const [query, setQuery] = useQueryState("q", "");

  const markets = useMemo(() => [...new Set(moves.map((m) => m.market))].sort(), [moves]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return moves.filter(
      (m) =>
        m.usd >= Number(minUsd) &&
        m.minutesAgo <= Number(window) &&
        (side === "all" || m.side === side) &&
        (market === "all" || m.market === market) &&
        (!q || (m.title ?? "").toLowerCase().includes(q) || traderName(m.username, m.wallet).toLowerCase().includes(q))
    );
  }, [moves, minUsd, window, side, market, query]);

  const bought = rows.reduce((a, m) => a + (m.side === "BUY" ? m.usd : 0), 0);
  const sold = rows.reduce((a, m) => a + (m.side === "SELL" ? m.usd : 0), 0);
  const biggest = rows.reduce<Move | null>((b, m) => (!b || m.usd > b.usd ? m : b), null);

  const oldestLoaded = moves.reduce((m, x) => Math.max(m, x.minutesAgo), 0);
  // the window reaches past the oldest move we loaded: totals cover less than the label says
  const cutOff = truncated && Number(window) > oldestLoaded;

  const exportCsv = () =>
    downloadCsv(
      "prediction-whales-moves.csv",
      toCsv(
        ["Time (UTC)", "Trader", "Wallet", "Action", "Side", "Market", "Price", "Shares", "Value", "Trader category", "Transaction"],
        rows.map((m) => [new Date(m.ts * 1000).toISOString(), traderName(m.username, m.wallet), m.wallet, m.side, m.outcome, m.title, m.price, m.size, Math.round(m.usd), m.market, m.tx])
      )
    );

  return (
    <div className="space-y-3">
      {!pro && (
        <UpsellBanner>
          Free shows moves from 4 or more hours ago{hidden > 0 ? `; ${hidden} newer moves are waiting` : ""}. Pro shows every move as it happens.
        </UpsellBanner>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat name="Moves" value={String(rows.length)} sub={`${new Set(rows.map((m) => m.wallet)).size} traders`} />
        <Stat name="Bought" value={usd(bought)} sub={`${rows.filter((m) => m.side === "BUY").length} buys`} />
        <Stat name="Sold" value={usd(sold)} sub={`${rows.filter((m) => m.side === "SELL").length} sells`} />
        <Stat name="Largest move" value={biggest ? usd(biggest.usd) : "n/a"} sub={biggest ? `${traderName(biggest.username, biggest.wallet)}, ${biggest.title ?? ""}` : "n/a"} />
      </div>

      {cutOff && (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm">
          These totals cover the newest moves only, back to {Math.round(oldestLoaded / 60)} hours ago. Older moves in this
          window weren&rsquo;t loaded, so the real totals are higher.
        </p>
      )}
      <div className="rounded-lg border border-line bg-panel px-4 py-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">Buying vs selling in this view</span>
          <Legend />
        </div>
        <SplitBar buy={bought} sell={sold} className="h-3" />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Window"
            value={window}
            onChange={setWindow}
            options={[{ value: "60", label: "1h" }, { value: "360", label: "6h" }, { value: "1440", label: "24h" }, { value: "10080", label: "7d" }]}
          />
          <Segmented
            label="Side"
            value={side}
            onChange={setSide}
            options={[
              { value: "all", label: "Buys & sells", icon: ArrowDownUp },
              { value: "BUY", label: "Buys", icon: ArrowUpRight },
              { value: "SELL", label: "Sells", icon: ArrowDownRight },
            ]}
          />
          <div className="ml-auto flex items-center gap-3">
            <CsvButton pro={pro} onClick={exportCsv} />
            <SearchBox value={query} onChange={setQuery} placeholder="Search market or trader" className="w-60" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="Size"
            value={minUsd}
            onChange={setMinUsd}
            options={[["0", "Any size"], ["500", "$500+"], ["1000", "$1K+"], ["5000", "$5K+"], ["10000", "$10K+"], ["50000", "$50K+"]].map(([v, t]) => ({ value: v, label: t }))}
          />
          <Segmented
            label="Trader category"
            value={market}
            onChange={setMarket}
            options={["all", ...markets].map((m) => ({ value: m, label: m === "all" ? "All" : label(m), icon: CATEGORY_ICONS[m] }))}
          />
        </div>
      </div>

      <div className="relative overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-dim">
              <th scope="col" className="px-3 py-2 text-left font-medium">When</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Trader</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Action</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Market</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Price</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Shares</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-dim">
                  {moves.length === 0 ? "No moves recorded yet. They appear after the next refresh." : "No moves match these filters. Try a longer window or a smaller size."}
                </td>
              </tr>
            )}
            {rows.slice(0, SHOWN).map((m, i) => (
              <tr key={`${m.tx}:${m.conditionId}:${m.side}:${i}`} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-dim"><span className="font-mono">{ago(m.minutesAgo)}</span> ago</td>
                <td className="px-3 py-2">
<Link href={`/whales/${m.wallet}`} className="flex items-center gap-2.5">
                    <Avatar wallet={m.wallet} size={26} priority={i === 0} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium hover:underline">{traderName(m.username, m.wallet)}</span>
                      <span className="block text-xs text-dim">{label(m.market)}</span>
                    </span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span aria-hidden className={`size-2.5 rounded-sm ${m.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                    {m.side === "BUY" ? "Bought" : "Sold"}
                  </span>{" "}
                  <Side outcome={m.outcome} />
                </td>
                <td className="max-w-0 w-[36%] px-3 py-2">
                  <Link href={`/markets/${m.conditionId}?outcome=${encodeURIComponent(m.outcome)}`} className="flex items-center gap-2.5" title={m.title ?? ""}>
                    <MarketImage src={m.icon} size={26} />
                    <span className="truncate hover:underline">{m.title ?? "Unknown market"}</span>
                  </Link>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(m.price)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{compact(m.size)}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(m.usd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > SHOWN && (
        <p className="text-xs text-dim">Showing the latest {SHOWN} of {rows.length} moves. Narrow the filters to see the rest.</p>
      )}
    </div>
  );
}
