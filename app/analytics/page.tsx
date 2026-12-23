import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { loadAnalytics, type Flow } from "@/lib/signals";
import { FREE_DELAY_HOURS, getViewer } from "@/lib/plan";
import { label, usd } from "@/lib/format";
import { ActivityGrid, FlowColumns, Legend, SplitBar } from "../charts";
import { MarketImage, PageHeader, Pills, Side, Skeleton, Stat, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Analytics", description: "Whale flow by category and market over the last 24 hours, 7 days or 30 days." };

const WINDOWS: [string, string][] = [["24h", "24 hours"], ["7d", "7 days"], ["30d", "30 days"]];
const HOURS: Record<string, number> = { "24h": 24, "7d": 168, "30d": 720 };

const hourFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: true, timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// Hourly columns for a day, daily columns beyond that, with empty buckets filled so time is to scale
function buckets(hourly: { t: number; buyUsd: number; sellUsd: number }[], hours: number, end: number) {
  const step = hours <= 24 ? 3600 : 86400;
  const count = hours <= 24 ? 24 : hours / 24;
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
    <ol className="space-y-2.5">
      {flows.map((f) => (
        <li key={`${f.conditionId}:${f.outcome}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2" title={f.title ?? ""}>
              <MarketImage src={f.icon} size={22} />
              <Side outcome={f.outcome} />
              <Link href={`/markets/${f.conditionId}?outcome=${encodeURIComponent(f.outcome)}`} className="truncate hover:underline">
                {f.title ?? "Unknown market"}
              </Link>
            </span>
            <span className="shrink-0 font-mono font-semibold tabular-nums">{usd(Math.abs(f.net))}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-raised" title={`${usd(f.buyUsd)} bought, ${usd(f.sellUsd)} sold`}>
              <div className={`h-1.5 rounded-full ${tone}`} style={{ width: `${Math.max(2, (Math.abs(f.net) / max) * 100)}%` }} />
            </div>
            <span className="w-28 shrink-0 text-right text-xs text-dim">
              {f.traders} trader{f.traders === 1 ? "" : "s"}, {f.trades} trade{f.trades === 1 ? "" : "s"}
            </span>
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
          <Link href="/pricing" className="font-medium text-yes hover:underline">Live with Pro</Link>
        </span>
      )}
    </div>
  );
  if (!data) return <>{pills}<div className="mt-3"><Unavailable /></div></>;

  const { totals, byCategory, inflows, outflows, hourly, activity, end } = data;
  const net = totals.buyUsd - totals.sellUsd;
  const tiles = [
    ["Bought", usd(totals.buyUsd), "By scored traders"],
    ["Sold", usd(totals.sellUsd), "By scored traders"],
    ["Net flow", `${net >= 0 ? "+" : "-"}${usd(Math.abs(net))}`, net >= 0 ? "More buying than selling" : "More selling than buying"],
    ["Trades", String(totals.trades), `Across ${totals.markets} market sides`],
  ];

  return (
    <div className="space-y-3">
      {pills}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([name, value, sub]) => <Stat key={name} name={name} value={value} sub={sub} />)}
      </div>

      {totals.trades === 0 ? (
        <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">
          No trades recorded in this window yet. Try a longer one.
        </p>
      ) : (
        <>
          <Panel title="Flow over time" sub={window === "24h" ? "Per hour, UTC" : "Per day, UTC"} aside={<Legend />}>
            <FlowColumns buckets={buckets(hourly, HOURS[window], end)} />
          </Panel>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            <Panel title="Biggest net buying" sub="Bought minus sold, per market side">
              <FlowList flows={inflows} tone="bg-buy" empty="No market saw net buying in this window." />
            </Panel>
            <Panel title="Biggest net selling" sub="Sold minus bought, per market side">
              <FlowList flows={outflows} tone="bg-sell" empty="No market saw net selling in this window." />
            </Panel>
          </div>

          <Panel title="Buying vs selling by trader category" sub="Grouped by the leaderboard each trader qualified on" aside={<Legend />}>
            <table className="w-full text-sm">
              <thead className="sr-only">
                <tr><th scope="col">Category</th><th scope="col">Split</th><th scope="col">Bought</th><th scope="col">Sold</th><th scope="col">Trades</th></tr>
              </thead>
              <tbody>
                {byCategory.map((c) => (
                  <tr key={c.market}>
                    <th scope="row" className="w-28 py-1.5 pr-3 text-left font-medium">{label(c.market)}</th>
                    <td className="py-1.5"><SplitBar buy={c.buyUsd} sell={c.sellUsd} className="h-2.5" /></td>
                    <td className="w-24 py-1.5 pl-3 text-right font-mono tabular-nums">{usd(c.buyUsd)}</td>
                    <td className="w-24 py-1.5 pl-3 text-right font-mono tabular-nums">{usd(c.sellUsd)}</td>
                    <td className="hidden w-28 py-1.5 pl-3 text-right text-xs text-dim sm:table-cell">{c.trades} trades</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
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
      <Suspense fallback={<Skeleton />}>
        <Analytics searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
