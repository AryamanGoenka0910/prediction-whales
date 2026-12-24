import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { loadTrackRecord, type Performance } from "@/lib/signals";
import { FREE_DELAY_HOURS, getViewer, publicTrackRecord } from "@/lib/plan";
import { cents, day, pct } from "@/lib/format";
import { Bar, EntryTrack } from "../charts";
import { Category, PageHeader, Side, TableSkeleton, StatStrip, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Track record", description: "How past Prediction Whales signals actually performed, resolved and unresolved." };

const clock = () => Date.now(); // runs per request, after the awaits; wrapped because the purity lint flags Date.now() in render
const ret = (x: number | null) => (x == null ? "n/a" : pct(x));
const tone = (x: number | null) => (x == null ? "" : Math.round(x * 100) > 0 ? "text-yes" : Math.round(x * 100) < 0 ? "text-no" : "text-dim");

function Breakdown({ title, first, rows, format }: { title: string; first: string; rows: Performance[]; format: (name: string) => React.ReactNode }) {
  return (
    <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
      <table className="w-full border-collapse text-sm">
        <caption className="border-b border-line px-2 py-2 sm:px-3 text-left font-semibold">{title}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-dim">
            <th scope="col" className="px-2 py-2 sm:px-3 text-left font-medium">{first}</th>
            <th scope="col" className="px-2 py-2 sm:px-3 text-right font-medium">Signals</th>
            <th scope="col" className="px-2 py-2 sm:px-3 text-right font-medium">Resolved</th>
            <th scope="col" className="px-2 py-2 sm:px-3 text-right font-medium">Hit rate</th>
            <th scope="col" className="px-2 py-2 sm:px-3 text-right font-medium">Avg return</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
              <th scope="row" className="px-2 py-2 sm:px-3 text-left font-sans font-medium">{format(r.name)}</th>
              <td className="px-2 py-2 sm:px-3 text-right">{r.signals}</td>
              <td className="px-2 py-2 sm:px-3 text-right">{r.resolved}</td>
              <td className="w-[24%] px-2 py-2 sm:px-3 text-right">
                {r.hitRate == null ? "n/a" : <>{(r.hitRate * 100).toFixed(0)}%<Bar value={r.hitRate} max={1} className="bg-whale" /></>}
              </td>
              <td className={`px-2 py-2 sm:px-3 text-right font-semibold ${tone(r.avgReturn)}`}>{ret(r.avgReturn)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const FIRST_ROWS = 100;

async function Record({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const [data, viewer, { show }] = await Promise.all([loadTrackRecord(), getViewer(), searchParams]);
  if (!data) return <Unavailable />;
  const { overall, byMarket, byBand } = data;
  // free: recent open signals stay Pro-first; filtered on the server so they never reach the browser
  const signals = publicTrackRecord(data.signals, viewer.pro, clock());
  const rows = show === "all" ? signals : signals.slice(0, FIRST_ROWS);

  if (!data.since) {
    return (
      <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">
        No signals have been tracked yet. The record starts with the next refresh.
      </p>
    );
  }

  const since = day(data.since);

  return (
    <div className="space-y-3">
      {overall.resolved === 0 && (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          Tracking began {since}. None of these markets has settled yet, so there is no hit rate to show. Returns
          below are price moves since each signal was first flagged, not realised results.
        </p>
      )}

      {/* Word for word from CFTC Rule 4.41(b), which also wants it prominent and right beside the results: don't edit, shrink or move it */}
      <p className="rounded-lg border border-line bg-panel px-4 py-3 text-sm leading-relaxed">
        These results are based on simulated or hypothetical performance results that have certain inherent limitations.
        Unlike the results shown in an actual performance record, these results do not represent actual trading. Also,
        because these trades have not actually been executed, these results may have under-or over-compensated for the
        impact, if any, of certain market factors, such as lack of liquidity. Simulated or hypothetical trading programs in
        general are also subject to the fact that they are designed with the benefit of hindsight. No representation is
        being made that any account will or is likely to achieve profits or losses similar to these being shown.
      </p>

      <StatStrip
        items={[
          { name: "Signals tracked", value: String(overall.signals), sub: `Since ${since}` },
          { name: "Resolved", value: String(overall.resolved), sub: `${overall.signals - overall.resolved} still open` },
          { name: "Hit rate", tone: "text-whale", value: overall.hitRate == null ? "n/a" : `${(overall.hitRate * 100).toFixed(0)}%`, sub: overall.resolved ? `${overall.wins} of ${overall.resolved} resolved signals won` : "Needs a resolved signal" },
          { name: "Avg return", tone: tone(overall.avgReturn), value: ret(overall.avgReturn), sub: "From first-flagged price, equal weight" },
        ]}
      >
        {overall.resolved > 0 && (
          <>
            <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
              <div className="bg-yes" style={{ width: `${(overall.wins / overall.resolved) * 100}%` }} />
              <div className="flex-1 bg-no" />
            </div>
            <p className="mt-2 flex justify-between text-xs text-dim">
              <span><span className="font-mono tabular-nums text-yes">{overall.wins}</span> won</span>
              <span><span className="font-mono tabular-nums text-no">{overall.resolved - overall.wins}</span> lost</span>
            </p>
          </>
        )}
      </StatStrip>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
        <Breakdown title="By category" first="Category" rows={byMarket} format={(n) => <Category market={n} />} />
        <Breakdown title="By conviction when first flagged" first="Conviction" rows={byBand} format={(n) => n} />
      </div>

      <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full border-collapse text-sm">
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">
            Every signal, newest first
            {rows.length < overall.signals && <span className="font-normal text-dim"> (latest {rows.length})</span>}
          </caption>
          <thead>
            <tr className="border-b border-line text-xs text-dim">
              <th scope="col" className="px-3 py-2 text-left font-medium">Market</th>
              <th scope="col" className="hidden px-3 py-2 text-right font-medium lg:table-cell">Flagged</th>
              <th scope="col" className="hidden px-3 py-2 text-right font-medium md:table-cell">Conviction</th>
              <th scope="col" className="hidden px-3 py-2 font-medium md:table-cell"><span className="flex justify-between"><span>Price then</span><span>Price now</span></span></th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Return</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const status = s.finalPrice == null ? "Open" : s.finalPrice > 0.5 ? "Won" : "Lost";
              const now = s.finalPrice ?? s.lastPrice;
              return (
                <tr key={`${s.conditionId}:${s.outcome}`} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
                  <td className="w-full max-w-0 px-3 py-2.5">
                    <div className="truncate font-medium" title={s.title ?? ""}>{s.title ?? s.conditionId}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-dim">
                      <Side outcome={s.outcome} />
                      <Category market={s.market} />
                      <span className="lg:hidden">{day(s.firstAt)}</span>
                      <span className="font-mono tabular-nums md:hidden">{cents(s.firstPrice)} to {cents(now)}</span>
                    </div>
                  </td>
                  <td className="hidden whitespace-nowrap px-3 py-2.5 text-right text-dim lg:table-cell">{day(s.firstAt)}</td>
                  <td className="hidden px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-whale md:table-cell">{s.firstScore.toFixed(2)}</td>
                  <td className="hidden min-w-52 px-3 py-2.5 md:table-cell">
                    <div className="flex items-baseline justify-between font-mono tabular-nums">
                      <span className="text-dim">{cents(s.firstPrice)}</span>
                      <span className="font-semibold">{cents(now)}</span>
                    </div>
                    <EntryTrack entry={s.firstPrice} price={now} verb="Flagged" />
                  </td>
                  <td className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums ${tone(s.return)}`}>{pct(s.return)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-semibold ${status === "Won" ? "bg-yes/15 text-yes" : status === "Lost" ? "bg-no/15 text-no" : "bg-raised text-dim"}`}>
                      {status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {rows.length < signals.length && (
        <Link href="/track-record?show=all" scroll={false} className="inline-block text-sm font-medium text-accent hover:underline">
          Show all {signals.length}
        </Link>
      )}

      {signals.length < data.signals.length && (
        <p className="text-sm text-dim">
          Open signals from the last {FREE_DELAY_HOURS} hours are on Pro.{" "}
          <Link href="/pricing" className="font-medium text-accent hover:underline">See them with Pro</Link>
        </p>
      )}

      <p className="text-xs leading-relaxed text-dim">
        A resolved signal returns its settlement value against the first-flagged price. An open signal uses the price
        we last fetched, which can be out of date. Signals first flagged under 5¢, before we set that minimum, are left
        out. Returns ignore fees, spread and slippage. Past results do not predict future ones.
      </p>
    </div>
  );
}

export default function TrackRecordPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/track-record"
        title="Track record"
        sub="Every signal we have flagged at 5¢ or more, the price when we flagged it, and what happened since. Losing signals stay in."
      />
      <Suspense fallback={<TableSkeleton />}>
        <Record searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
