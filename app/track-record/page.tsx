import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { loadTrackRecord, type Performance } from "@/lib/signals";
import { FREE_DELAY_HOURS, getViewer, publicTrackRecord } from "@/lib/plan";
import { cents, day, label, pct } from "@/lib/format";
import { PageHeader, Side, Skeleton, Stat, Unavailable, container } from "../ui";

export const metadata: Metadata = { title: "Track record", description: "How past Prediction Whales signals actually performed, resolved and unresolved." };

const clock = () => Date.now(); // runs per request, after the awaits; wrapped because the purity lint flags Date.now() in render
const ret = (x: number | null) => (x == null ? "n/a" : pct(x));
const tone = (x: number | null) => (x == null ? "" : Math.round(x * 100) > 0 ? "text-yes" : Math.round(x * 100) < 0 ? "text-no" : "text-dim");

function Breakdown({ title, first, rows, format }: { title: string; first: string; rows: Performance[]; format: (name: string) => string }) {
  return (
    <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
      <table className="w-full border-collapse text-sm">
        <caption className="border-b border-line px-3 py-2 text-left font-semibold">{title}</caption>
        <thead>
          <tr className="border-b border-line text-xs text-dim">
            <th scope="col" className="px-3 py-2 text-left font-medium">{first}</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Signals</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Resolved</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Hit rate</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Avg return</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-line/60 last:border-0">
              <th scope="row" className="px-3 py-2 text-left font-sans font-medium">{format(r.name)}</th>
              <td className="px-3 py-2 text-right">{r.signals}</td>
              <td className="px-3 py-2 text-right">{r.resolved}</td>
              <td className="px-3 py-2 text-right">{r.hitRate == null ? "n/a" : `${(r.hitRate * 100).toFixed(0)}%`}</td>
              <td className={`px-3 py-2 text-right ${tone(r.avgReturn)}`}>{ret(r.avgReturn)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

async function Record() {
  const [data, viewer] = await Promise.all([loadTrackRecord(), getViewer()]);
  if (!data) return <Unavailable />;
  const { overall, byMarket, byBand } = data;
  // free: recent open signals stay Pro-first; filtered on the server so they never reach the browser
  const signals = publicTrackRecord(data.signals, viewer.pro, clock());

  if (overall.signals === 0) {
    return (
      <p className="rounded-lg border border-line bg-panel p-6 text-sm text-dim">
        No signals have been tracked yet. The record starts with the next refresh.
      </p>
    );
  }

  const since = day(data.signals[data.signals.length - 1].firstAt);

  return (
    <div className="space-y-3">
      {overall.resolved === 0 && (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm">
          Tracking began {since}. None of these markets has settled yet, so there is no hit rate to show. Returns
          below are price moves since each signal was first flagged, not realised results.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat name="Signals tracked" value={String(overall.signals)} sub={`Since ${since}`} />
        <Stat name="Resolved" value={String(overall.resolved)} sub={`${overall.signals - overall.resolved} still open`} />
        <Stat
          name="Hit rate"
          value={overall.hitRate == null ? "n/a" : `${(overall.hitRate * 100).toFixed(0)}%`}
          sub={overall.resolved ? `${overall.wins} of ${overall.resolved} resolved signals won` : "Needs a resolved signal"}
        />
        <Stat name="Avg return" value={ret(overall.avgReturn)} sub="From first-flagged price, equal weight" tone={tone(overall.avgReturn)} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Breakdown title="By category" first="Category" rows={byMarket} format={label} />
        <Breakdown title="By conviction when first flagged" first="Conviction" rows={byBand} format={(n) => n} />
      </div>

      <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">
            Every signal, newest first
            {data.signals.length < overall.signals && <span className="font-normal text-dim"> (latest {data.signals.length})</span>}
          </caption>
          <thead>
            <tr className="border-b border-line text-xs text-dim">
              <th scope="col" className="px-3 py-2 text-left font-medium">Market</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Flagged</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Conviction</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Price then</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Price now</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Return</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {signals.map((s) => {
              const status = s.finalPrice == null ? "Open" : s.finalPrice > 0.5 ? "Won" : "Lost";
              return (
                <tr key={`${s.conditionId}:${s.outcome}`} className="border-b border-line/60 last:border-0">
                  <td className="max-w-0 w-[42%] px-3 py-2">
                    <div className="truncate font-medium" title={s.title ?? ""}>{s.title ?? s.conditionId}</div>
                    <div className="flex items-center gap-2 text-xs text-dim">
                      <Side outcome={s.outcome} />
                      {label(s.market)}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-dim">{day(s.firstAt)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{s.firstScore.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(s.firstPrice)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(s.finalPrice ?? s.lastPrice)}</td>
                  <td className={`px-3 py-2 text-right font-mono tabular-nums ${tone(s.return)}`}>{pct(s.return)}</td>
                  <td className={`px-3 py-2 text-right font-medium ${status === "Won" ? "text-yes" : status === "Lost" ? "text-no" : "text-dim"}`}>
                    {status}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {signals.length < data.signals.length && (
        <p className="text-sm text-dim">
          Open signals from the last {FREE_DELAY_HOURS} hours are on Pro.{" "}
          <Link href="/pricing" className="font-medium text-yes hover:underline">See them with Pro</Link>
        </p>
      )}

      <p className="text-xs leading-relaxed text-dim">
        A resolved signal returns its settlement value against the first-flagged price. An open signal uses the price
        from the last time it appeared in the feed, which can be out of date once it drops off. Returns ignore fees,
        spread and slippage. Past results do not predict future ones.
      </p>
    </div>
  );
}

export default function TrackRecordPage() {
  return (
    <div className={`${container} py-6`}>
      <PageHeader
        path="/track-record"
        title="Track record"
        sub="Every signal we have ever flagged, the price when we flagged it, and what happened since. Nothing is removed."
      />
      <Suspense fallback={<Skeleton />}>
        <Record />
      </Suspense>
    </div>
  );
}
