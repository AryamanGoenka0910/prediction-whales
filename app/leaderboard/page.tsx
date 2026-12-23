import type { Metadata } from "next";
import { Suspense } from "react";
import { loadLeaderboard, loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { LeaderboardTable } from "./leaderboard-table";
import { CATEGORIES, PERIODS, SORTS } from "./options";
import { PageHeader, Skeleton, Tabs, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Leaderboard", description: "Top Polymarket traders ranked by profit, volume and recent win rate." };

type Params = { period?: string; category?: string; sort?: string };
const pick = (options: [string, string][], value: string | undefined, fallback: string) =>
  options.some(([k]) => k === value) ? value! : fallback;

async function Board({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const period = pick(PERIODS, p.period, "month");
  const category = pick(CATEGORIES, p.category, "overall");
  const sort = pick(SORTS, p.sort, "pnl");
  const qs = (over: Params) => `/leaderboard?${new URLSearchParams({ period, category, sort, ...over })}`;

  const [rows, signals, viewer] = await Promise.all([loadLeaderboard(period, category, sort), loadSignals(), getViewer()]);

  // live signals each trader is in; Free counts only the signals Free can see
  const inSignals = new Map<string, number>();
  for (const s of gateSignals(signals?.signals ?? [], viewer.pro).visible) {
    for (const t of s.traders) inSignals.set(t.wallet, (inSignals.get(t.wallet) ?? 0) + 1);
  }

  return (
    <div className="space-y-4">
      <Tabs label="Period" options={PERIODS} current={period} href={(v) => qs({ period: v })} />
      {!rows ? (
        <Unavailable />
      ) : (
        <LeaderboardTable
          rows={rows.map((r) => ({ ...r, signals: inSignals.get(r.proxyWallet) ?? 0 }))}
          category={category}
          sort={sort}
          period={period}
        />
      )}
    </div>
  );
}

export default function LeaderboardPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/leaderboard"
        title="Leaderboard"
        sub="Polymarket's top 100 traders for any period and category, with each trader's recent win rate and wins vs losses. Profits are checked against each trader's own history, so this can differ from Polymarket's page."
      />
      <Suspense fallback={<Skeleton />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
