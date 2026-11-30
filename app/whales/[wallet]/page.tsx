import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { api, loadSignals, loadTrader } from "@/lib/signals";
import { followWhale, unfollowWhale } from "../../account-actions";
import { FREE_DELAY_HOURS, FREE_ROWS, gateSignals, getViewer, signalKey } from "@/lib/plan";
import { ago, byMarket, cents, compact, label, usd } from "@/lib/format";
import { LineChart } from "../../line-chart";
import { Avatar, MarketImage, More, Side, Skeleton, Stat, Unavailable, container, traderName } from "../../ui";

export const metadata: Metadata = { title: "Trader", description: "Polymarket trader profile: stats, positions and recent activity." };

const joined = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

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
  const markets = byMarket(t.positions);
  const positions = viewer.pro ? markets : markets.slice(0, FREE_ROWS);
  const trades = viewer.pro ? recent : recent.slice(0, FREE_ROWS);
  const tone = (n: number | null) => (n == null ? "" : n >= 0 ? "text-yes" : "text-no");
  const alerts = viewer.pro && viewer.user
    ? await api<{ enabled: boolean; follows: { wallet: string }[] }>(`/api/alerts?${new URLSearchParams({ userId: viewer.user.id })}`).catch(() => null)
    : null;
  const following = !!alerts?.follows.some((f) => f.wallet === t.wallet.toLowerCase());
  const SHOWN = 25;
  // one row per market; a hedge lists each leg, and what the whole position pays for each outcome
  // (every share pays $1 if its outcome wins)
  const posRow = (legs: (typeof positions)[number]) => {
    const [p] = legs;
    const hedged = legs.length > 1;
    const value = legs.reduce((a, l) => a + l.value, 0), pnl = legs.reduce((a, l) => a + l.pnl, 0);
    const perLeg = (f: (l: (typeof legs)[number]) => string) =>
      legs.map((l) => <span key={l.outcome} className="block">{f(l)}</span>);
    return (
      <tr key={p.conditionId} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
        <td className="max-w-0 w-[44%] px-3 py-2">
          <Link href={`/markets/${p.conditionId}${hedged ? "" : `?outcome=${encodeURIComponent(p.outcome)}`}`} className="flex items-center gap-2.5" title={p.title ?? ""}>
            <MarketImage src={p.icon} size={30} />
            <span className="min-w-0">
              <span className="block truncate hover:underline">{p.title ?? "Unknown market"}</span>
              {hedged ? (
                <span className="block truncate text-xs text-dim">
                  Hedged: pays {legs.map((l) => `${usd(l.size)} if ${l.outcome}`).join(" / ")}
                </span>
              ) : (
                <Side outcome={p.outcome} />
              )}
            </span>
          </Link>
        </td>
        <td className="px-3 py-2 text-right font-mono tabular-nums">{perLeg((l) => `${hedged ? `${l.outcome} ` : ""}${cents(l.avgPrice)}`)}</td>
        <td className="px-3 py-2 text-right font-mono tabular-nums">{perLeg((l) => cents(l.curPrice))}</td>
        <td className="px-3 py-2 text-right font-mono tabular-nums">{perLeg((l) => compact(l.size))}</td>
        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(value)}</td>
        <td className={`px-3 py-2 text-right font-mono tabular-nums ${tone(pnl)}`}>{usd(pnl)}</td>
      </tr>
    );
  };
  const pill = "inline-flex h-8 cursor-pointer items-center rounded-md border px-3 text-sm font-medium";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-4">
          <Avatar wallet={t.wallet} size={52} />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="mt-0.5 font-mono text-xs text-dim">{t.wallet}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {alerts?.enabled ? (
            <form action={following ? unfollowWhale : followWhale}>
              <input type="hidden" name="wallet" value={t.wallet} />
              <button
                type="submit"
                title={following ? "Stop Telegram alerts for this trader" : "Telegram alert on each trade of $1,000 or more"}
                className={`${pill} ${following ? "border-line hover:bg-raised" : "border-brand bg-brand text-white hover:bg-brand/85"}`}
              >
                {following ? "Following" : "Follow"}
              </button>
            </form>
          ) : !viewer.pro && (
            <Link href="/pricing" className={`${pill} border-line hover:bg-raised`} title="Pro: Telegram alerts on this trader's trades">
              Follow (Pro)
            </Link>
          )}
          {t.score && (
            <span className="rounded-md border border-line bg-panel px-2.5 py-1 text-sm" title="Our 0 to 1 quality score, from the category where this trader scored best">
              Quality <span className={`font-mono font-semibold ${t.score.score >= 0.5 ? "text-yes" : ""}`}>{t.score.score.toFixed(2)}</span>
              <span className="ml-2 text-dim">{label(t.score.market)}</span>
              <span className="ml-2 text-dim"><span className="font-mono">{(t.score.accuracy * 100).toFixed(0)}%</span> win</span>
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
        <Stat name="All-time P&L" value={t.allTimePnl == null ? "n/a" : usd(t.allTimePnl)} tone={tone(t.allTimePnl)} />
        <Stat name="30-day change" value={change == null ? "n/a" : `${change >= 0 ? "+" : "-"}${usd(Math.abs(change))}`} tone={tone(change)} />
        <Stat name="Volume" value={t.volume == null ? "n/a" : usd(t.volume)} sub="All time" />
        <Stat name="Markets traded" value={t.markets == null ? "n/a" : compact(t.markets)} />
        <Stat name="Biggest win" value={t.biggestWin == null ? "n/a" : usd(t.biggestWin)} />
        <Stat name="Joined" value={t.joinedAt ? joined.format(t.joinedAt * 1000) : "n/a"} />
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
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">Open positions ({markets.length})</caption>
          <thead>
            <tr className="border-b border-line text-xs text-dim">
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
            {positions.slice(0, SHOWN).map(posRow)}
          </tbody>
        </table>
        {positions.length > SHOWN && (
          <details className="border-t border-line">
            <summary className="cursor-pointer px-3 py-2 text-sm text-dim hover:text-fg">Show all {positions.length} positions</summary>
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <tbody>{positions.slice(SHOWN).map(posRow)}</tbody>
            </table>
          </details>
        )}
        <More hidden={markets.length - positions.length} what="positions" />
      </section>

      <section className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <caption className="border-b border-line px-3 py-2 text-left font-semibold">
            Recent trades{!viewer.pro && <span className="ml-3 font-normal text-dim">{FREE_DELAY_HOURS}h delay on Free</span>}
          </caption>
          <thead>
            <tr className="border-b border-line text-xs text-dim">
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
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-dim"><span className="font-mono">{ago((t.now - x.ts) / 60)}</span> ago</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span aria-hidden className={`size-2.5 rounded-sm ${x.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                    {x.side === "BUY" ? "Bought" : "Sold"}
                  </span>{" "}
                  <Side outcome={x.outcome} />
                </td>
                <td className="max-w-0 w-[50%] px-3 py-2">
                  <Link href={`/markets/${x.conditionId}?outcome=${encodeURIComponent(x.outcome)}`} className="flex items-center gap-2.5" title={x.title ?? ""}>
                    <MarketImage src={x.icon} size={26} />
                    <span className="truncate hover:underline">{x.title ?? "Unknown market"}</span>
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
