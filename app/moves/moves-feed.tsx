"use client";

import { useMemo, useState } from "react";
import type { Move } from "@/lib/signals";
import { cents, compact, label, usd } from "@/lib/format";
import { Legend, SplitBar } from "../charts";
import { Select, Side, traderName } from "../ui";

const SHOWN = 200;
const ago = (m: number) => (m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`);

function Tile({ name, value, sub }: { name: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-dim">{name}</div>
      <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums">{value}</div>
      <div className="truncate text-xs text-dim">{sub}</div>
    </div>
  );
}

export function MovesFeed({ moves }: { moves: Move[] }) {
  const [minUsd, setMinUsd] = useState("1000");
  const [window, setWindow] = useState("1440");
  const [side, setSide] = useState("all");
  const [market, setMarket] = useState("all");
  const [query, setQuery] = useState("");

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

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile name="Moves" value={String(rows.length)} sub={`${new Set(rows.map((m) => m.wallet)).size} traders`} />
        <Tile name="Bought" value={usd(bought)} sub={`${rows.filter((m) => m.side === "BUY").length} buys`} />
        <Tile name="Sold" value={usd(sold)} sub={`${rows.filter((m) => m.side === "SELL").length} sells`} />
        <Tile name="Largest move" value={biggest ? usd(biggest.usd) : "—"} sub={biggest ? `${traderName(biggest.username, biggest.wallet)} · ${biggest.title ?? ""}` : "—"} />
      </div>

      <div className="rounded-lg border border-line bg-panel px-4 py-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">Buying vs selling in this view</span>
          <Legend />
        </div>
        <SplitBar buy={bought} sell={sold} className="h-3" />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-panel px-3 py-2">
        <Select label="Size" value={minUsd} onChange={setMinUsd} options={[["500", "$500+"], ["1000", "$1K+"], ["5000", "$5K+"], ["10000", "$10K+"], ["50000", "$50K+"]]} />
        <Select label="Window" value={window} onChange={setWindow} options={[["60", "1 hour"], ["360", "6 hours"], ["1440", "24 hours"], ["10080", "7 days"]]} />
        <Select label="Side" value={side} onChange={setSide} options={[["all", "Buys and sells"], ["BUY", "Buys"], ["SELL", "Sells"]]} />
        <Select label="Trader category" value={market} onChange={setMarket} options={[["all", "All"], ...markets.map((m): [string, string] => [m, label(m)])]} />
        <label className="ml-auto block">
          <span className="sr-only">Search market or trader</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search market or trader"
            className="h-10 w-56 rounded-md border border-line bg-bg px-3 text-sm placeholder:text-dim md:h-8"
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-dim">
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
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums text-dim">{ago(m.minutesAgo)} ago</td>
                <td className="px-3 py-2">
                  <a href={`https://polymarket.com/profile/${m.wallet}`} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-2 hover:underline">
                    {traderName(m.username, m.wallet)}
                  </a>
                  <div className="text-xs text-dim">{label(m.market)}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span aria-hidden className={`size-2.5 rounded-sm ${m.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                    {m.side === "BUY" ? "Bought" : "Sold"}
                  </span>{" "}
                  <Side outcome={m.outcome} />
                </td>
                <td className="max-w-0 w-[36%] px-3 py-2">
                  <div className="truncate" title={m.title ?? ""}>
                    {m.eventSlug ? (
                      <a href={`https://polymarket.com/event/${m.eventSlug}`} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                        {m.title ?? m.eventSlug}
                      </a>
                    ) : (
                      m.title ?? "Unknown market"
                    )}
                  </div>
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
