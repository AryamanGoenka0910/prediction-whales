import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadSignals, type Signal } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { cents, usd } from "@/lib/format";
import { Bar, EntryTrack } from "../charts";
import { Avatar, Category, MarketImage, PageHeader, Side, TableSkeleton, StatStrip, Unavailable, container, traderName } from "../ui";

export const metadata: Metadata = { title: "Whales", description: "Every wallet behind the current signals, with its positions and stats." };

// One row per wallet, built from the traders behind the current signals
function aggregate(signals: Signal[]) {
  const byWallet = new Map<string, {
    wallet: string; username: string | null; rank: number; pnl: number; accuracy: number; quality: number | null;
    signals: number; capital: number; markets: Set<string>;
    top: { title: string; outcome: string; value: number; entry: number; price: number; tradeUrl?: string | null; icon?: string | null };
  }>();
  for (const s of signals) {
    for (const t of s.traders) {
      const value = t.size * s.curPrice;
      const position = { title: s.title, outcome: s.outcome, value, entry: t.avgPrice, price: s.curPrice, tradeUrl: s.tradeUrl, icon: s.icon };
      const w = byWallet.get(t.wallet);
      if (!w) {
        byWallet.set(t.wallet, {
          wallet: t.wallet, username: t.username, rank: t.rank, pnl: t.pnl, accuracy: t.accuracy,
          quality: t.compositeScore ?? null, signals: 1, capital: value, markets: new Set([s.market]), top: position,
        });
        continue;
      }
      w.signals += 1;
      w.capital += value;
      w.markets.add(s.market);
      // rank and PnL are per category leaderboard: keep the trader's best showing
      if (t.rank < w.rank) w.rank = t.rank;
      if (t.pnl > w.pnl) w.pnl = t.pnl;
      if (value > w.top.value) w.top = position;
    }
  }
  return [...byWallet.values()].sort((a, b) => b.capital - a.capital);
}

type Whale = ReturnType<typeof aggregate>[number];

function Who({ w }: { w: Whale }) {
  return (
    <Link href={`/whales/${w.wallet}`} className="flex min-w-0 items-center gap-3">
      <Avatar wallet={w.wallet} size={36} />
      <span className="min-w-0">
        <span className="block max-w-48 truncate font-semibold hover:underline">{traderName(w.username, w.wallet)}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs">{[...w.markets].map((m) => <Category key={m} market={m} />)}</span>
      </span>
    </Link>
  );
}

function Largest({ top }: { top: Whale["top"] }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <MarketImage src={top.icon} size={36} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium" title={top.title}>
          {top.tradeUrl ? (
            <a href={top.tradeUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">{top.title}</a>
          ) : top.title}
        </div>
        <div className="mt-1 flex items-center gap-2 text-xs text-dim">
          <Side outcome={top.outcome} />
          <span className="font-mono tabular-nums">{usd(top.value)}</span>
        </div>
      </div>
      <div className="w-24 shrink-0 sm:w-28">
        <div className="flex justify-between font-mono text-xs tabular-nums">
          <span className="text-dim"><span className="sr-only">Entry </span>{cents(top.entry)}</span>
          <span className="font-semibold"><span className="sr-only">Now </span>{cents(top.price)}</span>
        </div>
        <EntryTrack entry={top.entry} price={top.price} verb="Entered" />
      </div>
    </div>
  );
}

async function Whales() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  // Free: built only from the signals Free can see, so this page can't reveal newer ones
  const whales = aggregate(gateSignals(data.signals, viewer.pro).visible);
  if (whales.length === 0) {
    return <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">No whales in play yet. They appear after the next refresh.</p>;
  }

  const capital = whales.reduce((a, w) => a + w.capital, 0);
  const maxCapital = whales[0].capital; // sorted by capital
  const busiest = whales.reduce((b, w) => (w.signals > b.signals ? w : b));
  const sharpest = whales.reduce((b, w) => ((w.quality ?? 0) > (b.quality ?? 0) ? w : b));

  return (
    <div className="space-y-3">
      <StatStrip
        items={[
          { name: "Whales in play", tone: "text-whale", value: String(whales.length), sub: "Behind the live signals" },
          { name: "Capital in signals", tone: "text-whale", value: usd(capital), sub: `Largest: ${traderName(whales[0].username, whales[0].wallet)}, ${usd(maxCapital)}` },
          { name: "Most signals", value: String(busiest.signals), sub: traderName(busiest.username, busiest.wallet) },
          { name: "Top quality", value: sharpest.quality?.toFixed(2) ?? "n/a", sub: traderName(sharpest.username, sharpest.wallet) },
        ]}
      />

      {/* Phones and tablets: one card per whale instead of a table that scrolls sideways */}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:hidden">
        {whales.map((w) => (
          <li key={w.wallet} className="space-y-3 rounded-lg border border-line bg-panel p-3">
            <div className="flex items-center justify-between gap-3">
              <Who w={w} />
              <div className="text-right">
                <div className="font-mono font-semibold tabular-nums text-whale">{usd(w.capital)}</div>
                <div className="text-xs text-dim">in {w.signals} signal{w.signals === 1 ? "" : "s"}</div>
              </div>
            </div>
            <dl className="grid grid-cols-4 gap-2 text-sm">
              {[
                ["Best rank", `#${w.rank}`, ""],
                ["Month PnL", usd(w.pnl), w.pnl >= 0 ? "text-yes" : "text-no"],
                ["Win rate", `${w.accuracy.toFixed(0)}%`, ""],
                ["Quality", w.quality?.toFixed(2) ?? "n/a", ""],
              ].map(([k, v, c]) => (
                <div key={k}><dt className="text-xs text-dim">{k}</dt><dd className={`font-mono tabular-nums ${c}`}>{v}</dd></div>
              ))}
            </dl>
            <div className="border-t border-line/60 pt-3"><Largest top={w.top} /></div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-line bg-panel lg:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-dim">
              <th scope="col" className="px-3 py-2 text-left font-medium">Trader</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Best rank</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Month PnL</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Win rate</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Quality</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Signals</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Capital in signals</th>
              <th scope="col" className="py-2 pl-6 pr-3 text-left font-medium">Largest position</th>
            </tr>
          </thead>
          <tbody>
            {whales.map((w) => (
              <tr key={w.wallet} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                <td className="px-3 py-2.5"><Who w={w} /></td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-dim">#{w.rank}</td>
                <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${w.pnl >= 0 ? "text-yes" : "text-no"}`}>{usd(w.pnl)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{w.accuracy.toFixed(0)}%</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums">{w.quality != null ? w.quality.toFixed(2) : "n/a"}</td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-whale">{w.signals}</td>
                <td className="w-[11%] px-3 py-2.5 text-right font-mono tabular-nums">
                  <div className="font-semibold">{usd(w.capital)}</div>
                  <Bar value={w.capital} max={maxCapital} className="bg-whale" />
                </td>
                <td className="w-[38%] max-w-0 py-2.5 pl-6 pr-3"><Largest top={w.top} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function WhalesPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/whales"
        title="Whales"
        sub="Every top-ranked trader behind a live signal, ordered by how much capital they have in those positions."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Whales />
      </Suspense>
    </div>
  );
}
