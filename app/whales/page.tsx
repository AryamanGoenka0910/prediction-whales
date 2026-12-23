import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadSignals, type Signal } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { cents, label, usd } from "@/lib/format";
import { Avatar, MarketImage, PageHeader, Side, Skeleton, Unavailable, container, traderName } from "../ui";

export const metadata: Metadata = { title: "Whales", description: "Every wallet behind the current signals, with its positions and stats." };

// One row per wallet, built from the traders behind the current signals
function aggregate(signals: Signal[]) {
  const byWallet = new Map<string, {
    wallet: string; username: string | null; rank: number; pnl: number; accuracy: number; quality: number | null;
    signals: number; capital: number; markets: Set<string>;
    top: { title: string; outcome: string; value: number; entry: number; tradeUrl?: string | null; icon?: string | null };
  }>();
  for (const s of signals) {
    for (const t of s.traders) {
      const value = t.size * s.curPrice;
      const position = { title: s.title, outcome: s.outcome, value, entry: t.avgPrice, tradeUrl: s.tradeUrl, icon: s.icon };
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

async function Whales() {
  const [data, viewer] = await Promise.all([loadSignals(), getViewer()]);
  if (!data) return <Unavailable />;
  // Free: built only from the signals Free can see, so this page can't reveal newer ones
  const whales = aggregate(gateSignals(data.signals, viewer.pro).visible);
  if (whales.length === 0) {
    return <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">No whales in play yet. They appear after the next refresh.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-panel">
      <table className="w-full min-w-[900px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-dim">
            <th scope="col" className="px-3 py-2 font-medium">Trader</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Best rank</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Month PnL</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Win rate</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Quality</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Signals</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Capital in signals</th>
            <th scope="col" className="px-3 py-2 font-medium">Largest position</th>
          </tr>
        </thead>
        <tbody>
          {whales.map((w) => {
            const name = traderName(w.username, w.wallet);
            return (
              <tr key={w.wallet} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                <td className="px-3 py-2.5">
                  <Link href={`/whales/${w.wallet}`} className="flex items-center gap-3">
                    <Avatar wallet={w.wallet} size={30} />
                    <span>
                      <span className="block font-semibold hover:underline">{name}</span>
                      <span className="block text-xs text-dim">{[...w.markets].map(label).join(", ")}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums text-dim">#{w.rank}</td>
                <td className={`px-3 py-2 text-right font-mono tabular-nums ${w.pnl >= 0 ? "text-yes" : "text-no"}`}>{usd(w.pnl)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{w.accuracy.toFixed(0)}%</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{w.quality != null ? w.quality.toFixed(2) : "n/a"}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{w.signals}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{usd(w.capital)}</td>
                <td className="max-w-0 w-[32%] px-3 py-2">
                  <div className="flex items-center gap-2.5">
                    <MarketImage src={w.top.icon} size={30} />
                    <div className="min-w-0">
                  <div className="truncate" title={w.top.title}>
                    {w.top.tradeUrl ? (
                      <a href={w.top.tradeUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                        {w.top.title}
                      </a>
                    ) : (
                      w.top.title
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-dim">
                    <Side outcome={w.top.outcome} />
                    <span className="font-mono tabular-nums">{usd(w.top.value)}</span>
                    <span>entry <span className="font-mono tabular-nums">{cents(w.top.entry)}</span></span>
                  </div>
                    </div>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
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
      <Suspense fallback={<Skeleton />}>
        <Whales />
      </Suspense>
    </div>
  );
}
