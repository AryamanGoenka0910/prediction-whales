import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadSignals, loadTrader } from "@/lib/signals";
import { FREE_DELAY_HOURS, FREE_ROWS, gateSignals, getViewer, signalKey } from "@/lib/plan";
import { cents, compact, label, usd } from "@/lib/format";
import { LineChart } from "../../line-chart";
import { Side, Skeleton, Unavailable, container, traderName } from "../../ui";

export const metadata: Metadata = { title: "Trader" };

const ago = (now: number, ts: number) => {
  const m = Math.max(0, Math.floor((now - ts) / 60));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
};
const joined = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

function Tile({ name, value, sub, tone = "" }: { name: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-dim">{name}</div>
      <div className={`mt-0.5 font-mono text-xl font-semibold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="truncate text-xs text-dim">{sub}</div>}
    </div>
  );
}

function More({ hidden, what }: { hidden: number; what: string }) {
  if (hidden <= 0) return null;
  return (
    <Link href="/pricing" className="block border-t border-line px-3 py-2.5 text-center text-sm font-medium text-yes hover:bg-raised/60">
      {hidden} more {what} with Pro
    </Link>
  );
}

const th = "px-3 py-2 font-medium";

async function Profile({ params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  const [t, viewer, live] = await Promise.all([loadTrader(wallet.toLowerCase()), getViewer(), loadSignals()]);
  if (t === "missing") notFound();
  if (!t) return <Unavailable />;

  // free: same delay as the Signals and Moves pages, so this page can't be used to see them early
  const freeKeys = new Set(gateSignals(live?.signals ?? [], false).visible.map(signalKey));
  const signals = viewer.pro ? t.signals : t.signals.filter((s) => freeKeys.has(signalKey(s)));
  const recent = viewer.pro ? t.trades : t.trades.filter((x) => t.now - x.ts >= FREE_DELAY_HOURS * 3600);

  const name = traderName(t.name, t.wallet);
  const change = t.pnl.length > 1 ? t.pnl[t.pnl.length - 1].v - t.pnl[0].v : null;
  const positions = viewer.pro ? t.positions : t.positions.slice(0, FREE_ROWS);
  const trades = viewer.pro ? recent : recent.slice(0, FREE_ROWS);
  const tone = (n: number | null) => (n == null ? "" : n >= 0 ? "text-yes" : "text-no");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <p className="mt-0.5 font-mono text-xs text-dim">{t.wallet}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {t.score && (
            <span className="rounded-md border border-line bg-panel px-2.5 py-1 text-sm" title="Our 0–1 quality score, from the category where this trader scored best">
              Quality <span className={`font-mono font-semibold ${t.score.score >= 0.5 ? "text-yes" : ""}`}>{t.score.score.toFixed(2)}</span>
              <span className="text-dim"> · {label(t.score.market)} · {(t.score.accuracy * 100).toFixed(0)}% win</span>
            </span>
          )}
          <a
            href={`https://polymarket.com/profile/${t.wallet}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center rounded-md border border-line px-3 text-sm font-medium hover:bg-raised"
          >
            Polymarket profile ↗
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Tile name="All-time P&L" value={t.allTimePnl == null ? "—" : usd(t.allTimePnl)} tone={tone(t.allTimePnl)} />
        <Tile name="30-day change" value={change == null ? "—" : `${change >= 0 ? "+" : "-"}${usd(Math.abs(change))}`} tone={tone(change)} />
        <Tile name="Volume" value={t.volume == null ? "—" : usd(t.volume)} sub="All time" />
        <Tile name="Markets traded" value={t.markets == null ? "—" : compact(t.markets)} />
        <Tile name="Biggest win" value={t.biggestWin == null ? "—" : usd(t.biggestWin)} />
        <Tile name="Joined" value={t.joinedAt ? joined.format(t.joinedAt * 1000) : "—"} />
      </div>

      <section className="rounded-lg border border-line bg-panel p-4">
        <h2 className="font-semibold">P&amp;L, last 30 days</h2>
        <p className="mb-2 text-xs text-dim">Polymarket&rsquo;s running total for this wallet: trading results plus fees, rebates and rewards</p>
        <LineChart points={t.pnl} kind="usd" label="Profit and loss over 30 days" />
      </section>

      {t.signals.length > 0 && (
        <section className="rounded-lg border border-line bg-panel p-4">
          <h2 className="mb-2 font-semibold">In {t.signals.length} live signal{t.signals.length === 1 ? "" : "s"}</h2>
          {signals.length < t.signals.length && (
            <p className="mb-2 text-sm text-dim">
              {signals.length === 0 ? "All of them are" : `${t.signals.length - signals.length} are`} newer than {FREE_DELAY_HOURS} hours or outside the free top 10.{" "}
              <Link href="/pricing" className="font-medium text-yes hover:underline">See them with Pro</Link>
            </p>
          )}
          <ul className="flex flex-wrap gap-2">
            {signals.map((s) => (
              <li key={`${s.conditionId}:${s.outcome}`}>
                <Link
                  href={`/markets/${s.conditionId}?outcome=${encodeURIComponent(s.outcome)}`}
                  className="inline-flex max-w-[28rem] items-center gap-2 rounded-md border border-line px-2.5 py-1 text-sm hover:bg-raised"
                >
                  <Side outcome={s.outcome} />
                  <span className="truncate">{s.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">Open positions ({t.positions.length})</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-dim">
              <th scope="col" className={`${th} text-left`}>Market</th>
              <th scope="col" className={`${th} text-right`}>Entry</th>
              <th scope="col" className={`${th} text-right`}>Now</th>
              <th scope="col" className={`${th} text-right`}>Shares</th>
              <th scope="col" className={`${th} text-right`}>Value</th>
              <th scope="col" className={`${th} text-right`}>P&amp;L</th>
            </tr>
          </thead>
          <tbody>
            {positions.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-dim">No open positions.</td></tr>
            )}
            {positions.map((p) => (
              <tr key={`${p.conditionId}:${p.outcome}`} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                <td className="max-w-0 w-[44%] px-3 py-2">
                  <Link href={`/markets/${p.conditionId}?outcome=${encodeURIComponent(p.outcome)}`} className="block truncate underline-offset-2 hover:underline" title={p.title ?? ""}>
                    {p.title ?? "Unknown market"}
                  </Link>
                  <Side outcome={p.outcome} />
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(p.avgPrice)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(p.curPrice)}</td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{compact(p.size)}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(p.value)}</td>
                <td className={`px-3 py-2 text-right font-mono tabular-nums ${tone(p.pnl)}`}>{usd(p.pnl)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <More hidden={t.positions.length - positions.length} what="positions" />
      </section>

      <section className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">
            Recent trades{!viewer.pro && <span className="font-normal text-dim"> · {FREE_DELAY_HOURS}h delay on Free</span>}
          </caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-dim">
              <th scope="col" className={`${th} text-left`}>When</th>
              <th scope="col" className={`${th} text-left`}>Action</th>
              <th scope="col" className={`${th} text-left`}>Market</th>
              <th scope="col" className={`${th} text-right`}>Price</th>
              <th scope="col" className={`${th} text-right`}>Value</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No recent trades.</td></tr>
            )}
            {trades.map((x, i) => (
              <tr key={`${x.tx}:${i}`} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums text-dim">{ago(t.now, x.ts)} ago</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span aria-hidden className={`size-2.5 rounded-sm ${x.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                    {x.side === "BUY" ? "Bought" : "Sold"}
                  </span>{" "}
                  <Side outcome={x.outcome} />
                </td>
                <td className="max-w-0 w-[50%] px-3 py-2">
                  <Link href={`/markets/${x.conditionId}?outcome=${encodeURIComponent(x.outcome)}`} className="block truncate underline-offset-2 hover:underline" title={x.title ?? ""}>
                    {x.title ?? "Unknown market"}
                  </Link>
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(x.price)}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(x.size * x.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <More hidden={t.trades.length - trades.length} what="trades" />
      </section>
    </div>
  );
}

export default function TraderPage({ params }: { params: Promise<{ wallet: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <Suspense fallback={<Skeleton />}>
        <Profile params={params} />
      </Suspense>
    </div>
  );
}
