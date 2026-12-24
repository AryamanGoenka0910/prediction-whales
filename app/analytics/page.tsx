import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadAnalytics, type Flow } from "@/lib/signals";
import { FREE_DELAY_HOURS, getViewer } from "@/lib/plan";
import { usd } from "@/lib/format";
import { ActivityGrid, Bar, FlowColumns, Legend, SplitBar } from "../charts";
import { Category, MarketImage, PageHeader, Pills, Side, TableSkeleton, StatStrip, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Analytics", description: "Whale flow by category and market over the last 24 hours, 7 days or 30 days." };

const WINDOWS: [string, string][] = [["24h", "24 hours"], ["7d", "7 days"], ["30d", "30 days"]];
const HOURS: Record<string, number> = { "24h": 24, "7d": 168, "30d": 720 };

const hourFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: true, timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Hourly columns for a day, daily columns beyond that, with empty buckets filled so time is to scale
function buckets(hourly: { t: number; buyUsd: number; sellUsd: number }[], hours: number, end: number) {
  const step = hours <= 24 ? 3600 : 86400;
  const count = (hours <= 24 ? 24 : hours / 24) + 1; // the window starts partway through its first hour or day
  const last = Math.floor(end / step) * step;
  const sums = new Map<number, { buyUsd: number; sellUsd: number }>();
  for (const h of hourly) {
    const key = Math.floor(h.t / step) * step;
    const s = sums.get(key) ?? sums.set(key, { buyUsd: 0, sellUsd: 0 }).get(key)!;
    s.buyUsd += h.buyUsd;
    s.sellUsd += h.sellUsd;
  }
  const every = Math.ceil(count / 8);
  return Array.from({ length: count }, (_, i) => {
    const t = last - (count - 1 - i) * step;
    const d = new Date(t * 1000);
    const text = step === 3600 ? `${dayFmt.format(d)} ${hourFmt.format(d)} UTC` : dayFmt.format(d);
    return { label: text, tick: i % every === 0 ? (step === 3600 ? hourFmt.format(d) : dayFmt.format(d)) : null, ...(sums.get(t) ?? { buyUsd: 0, sellUsd: 0 }) };
  });
}

function Panel({ title, sub, children, aside }: { title: string; sub?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-panel p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {sub && <p className="text-xs text-dim">{sub}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

function FlowList({ flows, tone, empty }: { flows: Flow[]; tone: "bg-buy" | "bg-sell"; empty: string }) {
  const max = Math.max(1, ...flows.map((f) => Math.abs(f.net)));
  if (flows.length === 0) return <p className="py-6 text-center text-sm text-dim">{empty}</p>;
  return (
    <ol className="-mx-4 -mb-4 divide-y divide-line/60 border-t border-line">
      {flows.map((f) => (
        <li key={`${f.conditionId}:${f.outcome}`} className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-150 hover:bg-raised/60">
          <MarketImage src={f.icon} size={36} />
          <div className="min-w-0 flex-1">
            <Link href={`/markets/${f.conditionId}?outcome=${encodeURIComponent(f.outcome)}`} title={f.title ?? ""} className="block truncate font-medium hover:underline">
              {f.title ?? "Unknown market"}
            </Link>
            <div className="mt-1 flex items-center gap-2 text-xs text-dim">
              <Side outcome={f.outcome} />
              {f.traders} trader{f.traders === 1 ? "" : "s"}, {f.trades} trade{f.trades === 1 ? "" : "s"}
            </div>
          </div>
          <div className="w-24 shrink-0 text-right font-mono tabular-nums sm:w-36" title={`${usd(f.buyUsd)} bought, ${usd(f.sellUsd)} sold`}>
            <div className="font-semibold">{usd(Math.abs(f.net))}</div>
            <Bar value={Math.abs(f.net)} max={max} className={tone} />
          </div>
        </li>
      ))}
    </ol>
  );
}

async function Analytics({ searchParams }: { searchParams: Promise<{ window?: string }> }) {
  const requested = (await searchParams).window ?? "7d";
  const window = requested in HOURS ? requested : "7d";
  // Free: the same delay as the Moves page, applied by the API so newer trades never leave it
  const viewer = await getViewer();
  const data = await loadAnalytics(HOURS[window], viewer.pro ? 0 : FREE_DELAY_HOURS);
  const pills = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Pills label="Time window" options={WINDOWS} current={window} href={(w) => `/analytics?window=${w}`} />
      {!viewer.pro && (
        <span className="text-xs text-dim">
          Free shows data up to {FREE_DELAY_HOURS} hours ago.{" "}
          <Link href="/pricing" className="font-medium text-accent hover:underline">Live with Pro</Link>
        </span>
      )}
    </div>
  );
  if (!data) return <>{pills}<div className="mt-3"><Unavailable /></div></>;

  const { totals, byCategory, inflows, outflows, hourly, activity, end } = data;
  const net = totals.buyUsd - totals.sellUsd;
  const tiles = [
    { name: "Bought", value: usd(totals.buyUsd), sub: "By scored traders", tone: "text-buy" },
    { name: "Sold", value: usd(totals.sellUsd), sub: "By scored traders", tone: "text-sell" },
    { name: "Net flow", value: `${net >= 0 ? "+" : "-"}${usd(Math.abs(net))}`, sub: net >= 0 ? "More buying than selling" : "More selling than buying", tone: net >= 0 ? "text-buy" : "text-sell" },
    { name: "Trades", value: String(totals.trades), sub: `Across ${totals.markets} market sides`, tone: "text-whale" },
  ];

  return (
    <div className="space-y-3">
      {pills}

      <StatStrip items={tiles} />

      {totals.trades === 0 ? (
        <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">
          No trades recorded in this window yet. Try a longer one.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <Panel title="Flow over time" sub={window === "24h" ? "Per hour, UTC" : "Per day, UTC"} aside={<Legend />}>
              <FlowColumns buckets={buckets(hourly, HOURS[window], end)} />
            </Panel>
            <Panel title="Buying vs selling by trader category" sub="Grouped by the leaderboard each trader qualified on">
              <ul className="space-y-3">
                {byCategory.map((c) => (
                  <li key={c.market}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium">
                      <Category market={c.market} />
                      <span className="text-xs font-normal text-dim">{c.trades} trades</span>
                    </div>
                    <SplitBar buy={c.buyUsd} sell={c.sellUsd} />
                    <div className="mt-1 flex justify-between text-xs text-dim">
                      <span><span className="font-mono tabular-nums">{usd(c.buyUsd)}</span> bought</span>
                      <span><span className="font-mono tabular-nums">{usd(c.sellUsd)}</span> sold</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            <Panel title="Biggest net buying" sub="Bought minus sold, per market side">
              <FlowList flows={inflows} tone="bg-buy" empty="No market saw net buying in this window." />
            </Panel>
            <Panel title="Biggest net selling" sub="Sold minus bought, per market side">
              <FlowList flows={outflows} tone="bg-sell" empty="No market saw net selling in this window." />
            </Panel>
          </div>

        </>
      )}

      <Panel title="When whales trade" sub="Trades by weekday and hour (UTC), last 30 days regardless of the window above">
        <ActivityGrid cells={activity} />
      </Panel>
    </div>
  );
}

export default function AnalyticsPage({ searchParams }: { searchParams: Promise<{ window?: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/analytics"
        title="Analytics"
        sub="Where the scored traders are putting money and taking it out, built from their individual trades."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Analytics searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
