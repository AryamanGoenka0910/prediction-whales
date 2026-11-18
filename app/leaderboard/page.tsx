import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadLeaderboard, loadSignals } from "@/lib/signals";
import { usd } from "@/lib/format";
import { PageHeader, Pills, Skeleton, Unavailable, container, traderName } from "../ui";

export const metadata: Metadata = { title: "Leaderboard" };

const PERIODS: [string, string][] = [["day", "24 hours"], ["week", "7 days"], ["month", "30 days"], ["all", "All time"]];
const CATEGORIES: [string, string][] = [
  ["overall", "Overall"], ["crypto", "Crypto"], ["politics", "Politics"], ["sports", "Sports"],
  ["economics", "Economics"], ["finance", "Finance"], ["mentions", "Mentions"],
];
const SORTS: [string, string][] = [["pnl", "Profit"], ["volume", "Volume"]];

type Params = { period?: string; category?: string; sort?: string };
const pick = (options: [string, string][], value: string | undefined, fallback: string) =>
  options.some(([k]) => k === value) ? value! : fallback;

async function Board({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const period = pick(PERIODS, p.period, "month");
  const category = pick(CATEGORIES, p.category, "overall");
  const sort = pick(SORTS, p.sort, "pnl");
  const href = (over: Params) => `/leaderboard?${new URLSearchParams({ period, category, sort, ...over })}`;

  const [rows, signals] = await Promise.all([loadLeaderboard(period, category, sort), loadSignals()]);

  // how many live signals each wallet is part of
  const inSignals = new Map<string, number>();
  for (const s of signals?.signals ?? []) for (const t of s.traders) inSignals.set(t.wallet, (inSignals.get(t.wallet) ?? 0) + 1);

  const max = Math.max(1, ...(rows ?? []).map((r) => Math.abs(sort === "pnl" ? r.pnl : r.vol)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-line bg-panel px-3 py-2">
        <Pills label="Period" options={PERIODS} current={period} href={(v) => href({ period: v })} />
        <Pills label="Rank by" options={SORTS} current={sort} href={(v) => href({ sort: v })} />
        <Pills label="Category" options={CATEGORIES} current={category} href={(v) => href({ category: v })} />
      </div>

      {!rows ? (
        <Unavailable />
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">Polymarket returned no traders for this combination.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-dim">
                <th scope="col" className="w-14 px-3 py-2 text-right font-medium">#</th>
                <th scope="col" className="px-3 py-2 text-left font-medium">Trader</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Profit</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Volume</th>
                <th scope="col" className="w-[26%] px-3 py-2 text-left font-medium">{sort === "pnl" ? "Profit" : "Volume"} vs #1</th>
                <th scope="col" className="px-3 py-2 text-right font-medium" title="Our 0–1 trader quality score: recent win rate, win size vs loss size, category focus. Blank if we haven't scored this trader.">Quality</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Live signals</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const value = sort === "pnl" ? r.pnl : r.vol;
                const n = inSignals.get(r.proxyWallet) ?? 0;
                return (
                  <tr key={r.proxyWallet} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums text-dim">{r.rank}</td>
                    <td className="px-3 py-1.5">
                      <Link href={`/whales/${r.proxyWallet}`} className="font-medium text-accent underline-offset-2 hover:underline">
                        {traderName(r.userName, r.proxyWallet)}
                      </Link>
                      {r.xUsername && <span className="ml-2 text-xs text-dim">@{r.xUsername}</span>}
                    </td>
                    <td className={`px-3 py-1.5 text-right font-mono tabular-nums ${r.pnl >= 0 ? "text-yes" : "text-no"}`}>{usd(r.pnl)}</td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">{usd(r.vol)}</td>
                    <td className="px-3 py-1.5">
                      <div aria-hidden className="h-1.5 rounded-full bg-raised">
                        <div className="h-1.5 rounded-full bg-accent" style={{ width: `${Math.max(1, (Math.abs(value) / max) * 100)}%` }} />
                      </div>
                    </td>
                    <td className={`px-3 py-1.5 text-right font-mono tabular-nums ${r.score == null ? "text-dim" : r.score >= 0.5 ? "text-yes" : ""}`}>
                      {r.score == null ? "—" : r.score.toFixed(2)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                      {n > 0 ? <Link href="/whales" className="font-semibold text-accent underline-offset-2 hover:underline">{n}</Link> : <span className="text-dim">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function LeaderboardPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        title="Leaderboard"
        sub="Polymarket's top 100 traders by profit or volume, for any period and category. The last column shows who is in one of our live signals."
      />
      <Suspense fallback={<Skeleton />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
