import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { loadFollows, loadSignals, loadTrader } from "@/lib/signals";
import { FollowButton } from "../../follow-buttons";
import { FREE_DELAY_HOURS, FREE_ROWS, gateSignals, getViewer, signalKey } from "@/lib/plan";
import { byMarket, cents, compact, usd } from "@/lib/format";
import { Bar, EntryTrack } from "../../charts";
import { LineChart } from "../../line-chart";
import { Avatar, Category, MarketImage, More, Side, Skeleton, TradeList, Unavailable, container, traderName } from "../../ui";

export const metadata: Metadata = { title: "Trader", description: "Polymarket trader profile: stats, positions and recent activity." };

const joined = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

const panel = "overflow-hidden rounded-lg border border-line bg-panel";
const scroller = "relative max-h-[640px] overflow-auto focus-visible:-outline-offset-2";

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
  const markets = byMarket(t.positions);
  const positions = viewer.pro ? markets : markets.slice(0, FREE_ROWS);
  const trades = viewer.pro ? recent : recent.slice(0, FREE_ROWS);
  const tone = (n: number | null) => (n == null ? "" : n >= 0 ? "text-yes" : "text-no");
  const follows = viewer.user ? await loadFollows(viewer.user.id) : null;
  const following = !!follows?.traders.includes(t.wallet.toLowerCase());
  const gained = t.pnl.map((x) => ({ t: x.t, v: x.v - t.pnl[0].v })); // from zero, so a month's result shows against a large total
  const maxValue = Math.max(0, ...positions.map((legs) => legs.reduce((a, l) => a + l.value, 0)));

  // one row per market; a hedge lists each leg, and what the whole position pays for each outcome
  // (every share pays $1 if its outcome wins)
  const posRow = (legs: (typeof positions)[number]) => {
    const [p] = legs;
    const hedged = legs.length > 1;
    const value = legs.reduce((a, l) => a + l.value, 0), pnl = legs.reduce((a, l) => a + l.pnl, 0);
    return (
      <tr key={p.conditionId} className="border-b border-line/60 transition-colors duration-150 last:border-0 hover:bg-raised/60">
        <td className="w-full max-w-0 px-4 py-2.5">
          <Link href={`/markets/${p.conditionId}${hedged ? "" : `?outcome=${encodeURIComponent(p.outcome)}`}`} className="flex items-center gap-3" title={p.title ?? ""}>
            <MarketImage src={p.icon} size={36} />
            <span className="min-w-0">
              <span className="block truncate font-medium hover:underline">{p.title ?? "Unknown market"}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-dim">
                {hedged ? `Hedged: pays ${legs.map((l) => `${usd(l.size)} if ${l.outcome}`).join(" / ")}` : <Side outcome={p.outcome} />}
                <span className="font-mono tabular-nums md:hidden">{legs.map((l) => `${cents(l.avgPrice)} to ${cents(l.curPrice)}`).join(", ")}</span>
              </span>
            </span>
          </Link>
        </td>
        <td className="hidden min-w-44 space-y-2 px-3 py-2.5 md:table-cell">
          {legs.map((l) => (
            <div key={l.outcome}>
              <div className="flex items-baseline justify-between gap-2 whitespace-nowrap font-mono text-xs tabular-nums">
                <span className="text-dim">{hedged && <span className="font-sans">{l.outcome} </span>}{cents(l.avgPrice)}</span>
                <span className="text-sm font-semibold">{cents(l.curPrice)}</span>
              </div>
              <EntryTrack entry={l.avgPrice} price={l.curPrice} verb="Entered" />
            </div>
          ))}
        </td>
        <td className="hidden px-3 py-2.5 text-right font-mono tabular-nums sm:table-cell">{legs.map((l) => <span key={l.outcome} className="block">{compact(l.size)}</span>)}</td>
        <td className="min-w-20 px-3 py-2.5 text-right font-mono tabular-nums">
          <div className="font-semibold">{usd(value)}</div>
          <Bar value={value} max={maxValue} className="bg-whale" />
        </td>
        <td className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${tone(pnl)}`}>{usd(pnl)}</td>
      </tr>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar wallet={t.wallet} size={56} />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="mt-1 break-all font-mono text-xs text-dim">{t.wallet}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(!viewer.user || follows) && <FollowButton wallet={t.wallet} name={name} following={following} />}
          <a
            href={`https://polymarket.com/profile/${t.wallet}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-line px-3 text-sm font-medium transition-colors duration-150 hover:bg-raised"
          >
            Polymarket profile <ExternalLink aria-hidden className="size-4" />
          </a>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="pnl" className={panel}>
          <div className="p-4 md:p-5">
            <h2 id="pnl" className="text-sm font-medium text-dim">P&amp;L, last 30 days</h2>
            <p className={`mt-1 font-mono text-5xl font-semibold tabular-nums ${tone(change)}`}>
              {change == null ? "n/a" : `${change >= 0 ? "+" : "-"}${usd(Math.abs(change))}`}
            </p>
            <p className="mt-1 text-xs text-dim">Change in Polymarket&rsquo;s running total for this wallet: trading results plus fees, rebates and rewards</p>
          </div>
          <div className="px-2 pb-3 md:px-3">
            <LineChart
              points={gained}
              kind="usd"
              height={t.signals.length > 2 ? 440 : 320} // level with the panel beside it, which lists the signals
              color={change == null ? undefined : change >= 0 ? "var(--color-yes)" : "var(--color-no)"}
              label="Profit and loss since 30 days ago"
            />
          </div>
        </section>

        <section aria-label="Trader record" className={panel}>
          {t.score && (
            <div className="border-b border-line p-4 md:p-5">
              <h2 className="text-sm font-medium text-dim">Quality score</h2>
              <p className="mt-1 flex items-baseline justify-between gap-3">
                <span className="font-mono text-3xl font-semibold tabular-nums text-whale">{t.score.score.toFixed(2)}</span>
                <span className="text-sm text-dim"><span className="font-mono font-semibold tabular-nums text-fg">{(t.score.accuracy * 100).toFixed(0)}%</span> win</span>
              </p>
              <Bar value={t.score.score} max={1} className="bg-whale" />
              <p className="mt-2 text-xs"><Category market={t.score.market} /></p>
              <p className="mt-1 text-xs text-dim">Our 0 to 1 score, from the category where this trader does best.</p>
            </div>
          )}
          <dl className="divide-y divide-line/60 px-4 py-1 text-sm md:px-5">
            {[
              ["All-time P&L", t.allTimePnl == null ? "n/a" : usd(t.allTimePnl), tone(t.allTimePnl)],
              ["Biggest win", t.biggestWin == null ? "n/a" : usd(t.biggestWin), ""],
              ["All-time volume", t.volume == null ? "n/a" : usd(t.volume), ""],
              ["Markets traded", t.markets == null ? "n/a" : compact(t.markets), ""],
              ["Joined", t.joinedAt ? joined.format(t.joinedAt * 1000) : "n/a", ""],
            ].map(([k, v, c]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-dim">{k}</dt>
                <dd className={`font-mono font-semibold tabular-nums ${c}`}>{v}</dd>
              </div>
            ))}
          </dl>
          {t.signals.length > 0 && (
            <div className="border-t border-line">
              <h2 className="px-4 pt-3.5 font-semibold text-whale md:px-5">In {t.signals.length} live signal{t.signals.length === 1 ? "" : "s"}</h2>
              {signals.length < t.signals.length && (
                <p className="px-4 pt-1 text-sm text-dim md:px-5">
                  {signals.length === 0 ? "All of them are" : `${t.signals.length - signals.length} are`} newer than {FREE_DELAY_HOURS} hours or outside the free top 10.{" "}
                  <Link href="/pricing" className="font-medium text-accent hover:underline">See them with Pro</Link>
                </p>
              )}
              <ul aria-label="Live signals" tabIndex={0} className="mt-2 max-h-[220px] divide-y divide-line/60 overflow-y-auto focus-visible:-outline-offset-2">
                {signals.map((s) => (
                  <li key={`${s.conditionId}:${s.outcome}`}>
                    <Link
                      href={`/markets/${s.conditionId}?outcome=${encodeURIComponent(s.outcome)}`}
                      title={s.title}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors duration-150 hover:bg-raised/60 focus-visible:-outline-offset-2 md:px-5"
                    >
                      <Side outcome={s.outcome} />
                      <span className="min-w-0 flex-1 truncate">{s.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="positions" className={panel}>
          <h2 id="positions" className="border-b border-line px-4 py-3 font-semibold">Open positions ({markets.length})</h2>
          <div role="group" aria-labelledby="positions" tabIndex={0} className={scroller}>
            <table aria-labelledby="positions" className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-panel text-xs text-dim shadow-[inset_0_-1px_0_var(--color-line)]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left font-medium">Market</th>
                  <th scope="col" className="hidden px-3 py-2.5 font-medium md:table-cell"><span className="flex justify-between"><span>Entry</span><span>Now</span></span></th>
                  <th scope="col" className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">Shares</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Value</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                {positions.length === 0 && (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No open positions.</td></tr>
                )}
                {positions.map(posRow)}
              </tbody>
            </table>
          </div>
          <More hidden={markets.length - positions.length} what="positions" />
        </section>

        <section aria-labelledby="trades" className={panel}>
          <h2 id="trades" className="border-b border-line px-4 py-3 font-semibold">
            Recent trades{!viewer.pro && <span className="ml-3 text-sm font-normal text-dim">{FREE_DELAY_HOURS}h delay on Free</span>}
          </h2>
          <div role="group" aria-labelledby="trades" tabIndex={0} className={scroller}>
            {trades.length === 0
              ? <p className="px-3 py-8 text-center text-sm text-dim">No recent trades.</p>
              : <TradeList items={trades.map((x) => ({ ...x, usd: x.size * x.price, minutesAgo: (t.now - x.ts) / 60 }))} />}
          </div>
          <More hidden={t.trades.length - trades.length} what="trades" />
        </section>
      </div>
    </div>
  );
}

export default function TraderPage({ params }: { params: Promise<{ wallet: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-14" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-[460px]" /><Skeleton className="h-[460px]" /></div>
          </div>
        }
      >
        <Profile params={params} />
      </Suspense>
    </div>
  );
}
