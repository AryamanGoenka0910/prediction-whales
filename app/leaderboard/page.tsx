import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartColumn, DollarSign } from "lucide-react";
import { loadLeaderboard, loadSignals } from "@/lib/signals";
import { gateSignals, getViewer } from "@/lib/plan";
import { LeaderboardTable } from "./leaderboard-table";
import { CATEGORIES, PERIODS, SORTS } from "./options";
import { CATEGORY_ICONS, CATEGORY_TONES, PageHeader, Segmented, TableSkeleton, Tabs, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Leaderboard", description: "Top Polymarket traders ranked by profit, volume and recent win rate." };

type Params = { period?: string; category?: string; sort?: string };
const pick = (options: [string, string][], value: string | undefined, fallback: string) =>
  options.some(([k]) => k === value) ? value! : fallback;

async function Rows({ period, category, sort }: Required<Params>) {
  const [rows, signals, viewer] = await Promise.all([loadLeaderboard(period, category, sort), loadSignals(), getViewer()]);
  if (!rows) return <Unavailable />;

  // live signals each trader is in; Free counts only the signals Free can see
  const inSignals = new Map<string, number>();
  for (const s of gateSignals(signals?.signals ?? [], viewer.pro).visible) {
    for (const t of s.traders) inSignals.set(t.wallet, (inSignals.get(t.wallet) ?? 0) + 1);
  }
  return <LeaderboardTable rows={rows.map((r) => ({ ...r, signals: inSignals.get(r.proxyWallet) ?? 0 }))} category={category} sort={sort} />;
}

async function Board({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const period = pick(PERIODS, p.period, "month");
  const category = pick(CATEGORIES, p.category, "overall");
  const sort = pick(SORTS, p.sort, "pnl");
  const qs = (over: Params) => `/leaderboard?${new URLSearchParams({ period, category, sort, ...over })}`;

  return (
    <div className="space-y-4">
      <Tabs label="Period" options={PERIODS} current={period} href={(v) => qs({ period: v })} />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Category"
          value={category}
          href={(v) => qs({ category: v })}
          options={CATEGORIES.map(([v, text]) => ({ value: v, label: text, icon: CATEGORY_ICONS[v], tone: CATEGORY_TONES[v] }))}
        />
        <Segmented
          label="Ranked by"
          value={sort}
          href={(v) => qs({ sort: v })}
          options={[{ value: "pnl", label: "Profit", icon: DollarSign }, { value: "volume", label: "Volume", icon: ChartColumn }]}
        />
      </div>
      {/* the key makes a new board show its skeleton instead of leaving the old rows up */}
      <Suspense key={qs({})} fallback={<TableSkeleton />}>
        <Rows period={period} category={category} sort={sort} />
      </Suspense>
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
      <Suspense fallback={<TableSkeleton />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
