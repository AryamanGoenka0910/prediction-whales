import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FEED_MIN_USD, activityFeed } from "@/lib/dashboard";
import { ago, cents, pct, usd } from "@/lib/format";
import { FREE_DELAY_HOURS, PRO_FOLLOWS, followLimit, gateSignals, getViewer } from "@/lib/plan";
import { loadDashboard, loadLeaderboard, loadSignals, type Dashboard } from "@/lib/signals";
import { followWhale, savePriceAlert } from "../account-actions";
import { FollowButton, TrackButton } from "../follow-buttons";
import { Avatar, MarketImage, PageHeader, Side, Skeleton, Unavailable, UpsellBanner, container, traderName } from "../ui";

export const metadata: Metadata = { title: "Dashboard", description: "The traders and markets you follow, and what they did lately." };

const panel = "overflow-hidden rounded-lg border border-line bg-panel";
const tone = (n: number | null) => (n == null || n === 0 ? "" : n > 0 ? "text-yes" : "text-no");
const changeTone = (n: number | null) => tone(n == null ? null : Math.round(n * 100)); // no colour on a change that shows as 0%
const signed = (n: number) => `${n > 0 ? "+" : ""}${usd(n)}`;

function Figure({ name, value, className = "" }: { name: string; value: string; className?: string }) {
  return (
    <div>
      <dt className="text-xs text-dim">{name}</dt>
      <dd className={`font-mono text-sm font-semibold tabular-nums ${className}`}>{value}</dd>
    </div>
  );
}

function PanelHead({ title, count, max }: { title: string; count: number; max: number }) {
  return (
    <div className="flex items-baseline justify-between border-b border-line px-4 py-3">
      <h2 className="font-semibold">{title}</h2>
      <span className="text-xs text-dim"><span className="font-mono">{count}</span> of <span className="font-mono">{max}</span></span>
    </div>
  );
}

function Traders({ d, pro }: { d: Dashboard; pro: boolean }) {
  return (
    <ul className="divide-y divide-line/70">
      {d.traders.map((t) => {
        const name = traderName(t.data?.name ?? null, t.wallet);
        const last = t.data?.trades.find((x) => pro || d.now - x.ts >= FREE_DELAY_HOURS * 3600);
        return (
          <li key={t.wallet} className="space-y-3 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/whales/${t.wallet}`} className="flex min-w-0 items-center gap-3 font-semibold hover:underline">
                <Avatar wallet={t.wallet} size={30} />
                <span className="truncate">{name}</span>
              </Link>
              <FollowButton wallet={t.wallet} name={name} following />
            </div>
            {t.data ? (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Figure name="Open positions" value={t.data.value == null ? "n/a" : usd(t.data.value)} />
                <Figure name="30-day P&L" value={t.data.pnl30d == null ? "n/a" : signed(t.data.pnl30d)} className={tone(t.data.pnl30d)} />
                <Figure name="Win rate" value={t.winRate == null ? "n/a" : `${Math.round(t.winRate * 100)}%`} />
                <Figure name="Last trade" value={last ? `${ago((d.now - last.ts) / 60)} ago` : "n/a"} />
              </dl>
            ) : <p className="text-sm text-dim">Couldn&rsquo;t load this trader just now.</p>}
          </li>
        );
      })}
    </ul>
  );
}

function PriceAlert({ m, title, pro, telegram }: { m: Dashboard["markets"][number]; title: string; pro: boolean; telegram: Dashboard["telegram"] }) {
  if (!pro) return <Link href="/pricing" className="text-sm text-dim underline hover:text-fg">Get a price alert with Pro</Link>;
  const small = "inline-flex h-8 cursor-pointer items-center rounded-md border border-line px-3 text-sm font-medium transition-colors duration-150 hover:bg-raised";
  const id = `alert-${m.conditionId}-${m.outcome}`;
  return (
    <form action={savePriceAlert} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="conditionId" value={m.conditionId} />
      <input type="hidden" name="outcome" value={m.outcome} />
      {m.alert ? (
        <>
          <span>Telegram alert when it {m.alert.above ? "rises" : "falls"} to <b className="font-mono">{cents(m.alert.target)}</b></span>
          <button type="submit" aria-label={`Remove price alert, ${title}`} className={small}>Remove</button>
        </>
      ) : (
        <>
          <label htmlFor={id}>Alert me at</label>
          <input id={id} name="cents" type="number" min={1} max={99} step={1} required placeholder="60" className="h-8 w-16 rounded-md border border-dim/55 bg-panel px-2 font-mono placeholder:text-dim focus:border-accent" />
          <span aria-hidden>¢</span>
          <button type="submit" aria-label={`Set price alert, ${title}`} className={small}>Set</button>
        </>
      )}
      {!telegram.linked && <Link href="/account" className="text-dim underline hover:text-fg">Connect Telegram to receive it</Link>}
    </form>
  );
}

function Markets({ d, pro }: { d: Dashboard; pro: boolean }) {
  return (
    <ul className="divide-y divide-line/70">
      {d.markets.map((m) => {
        const price = m.data ? m.data.finalPrice ?? m.data.price : null;
        const change = (from: number | null | undefined) => (price == null || !from ? null : (price - from) / from);
        const day = m.data?.finalPrice != null ? null : change(m.data?.priceDayAgo), since = change(m.startPrice);
        const title = m.data?.title ?? "Unknown market";
        return (
          <li key={`${m.conditionId}:${m.outcome}`} className="space-y-3 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/markets/${m.conditionId}?outcome=${encodeURIComponent(m.outcome)}`} className="flex min-w-0 items-center gap-3" title={title}>
                <MarketImage src={m.icon} size={30} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold hover:underline">{title}</span>
                  <Side outcome={m.outcome} />
                </span>
              </Link>
              <TrackButton conditionId={m.conditionId} outcome={m.outcome} title={title} tracking />
            </div>
            {m.data ? (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Figure name={m.data.finalPrice != null ? "Settled at" : m.data.closed ? "Last price" : "Price"} value={price == null ? "n/a" : cents(price)} />
                <Figure name="24 hours" value={day == null ? "n/a" : pct(day)} className={changeTone(day)} />
                <Figure name="Since you tracked" value={since == null ? "n/a" : pct(since)} className={changeTone(since)} />
                <Figure name="Tracked from" value={m.startPrice == null ? "n/a" : cents(m.startPrice)} />
              </dl>
            ) : <p className="text-sm text-dim">Couldn&rsquo;t load this market just now.</p>}
            {m.kalshi && m.data?.finalPrice == null && (
              <a href={m.kalshi.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-dim underline hover:text-fg">
                {m.kalshi.quality === "exact" ? "Same bet on Kalshi" : "Similar bet on Kalshi (deadline or price source differs)"}: <span className="font-mono">{cents(m.kalshi.price)}</span> ↗
              </a>
            )}
            {d.telegram.enabled && m.data && !m.data.closed && m.data.finalPrice == null && <PriceAlert m={m} title={title} pro={pro} telegram={d.telegram} />}
          </li>
        );
      })}
    </ul>
  );
}

// Starting points for an empty dashboard
async function SuggestedTraders() {
  const rows = (await loadLeaderboard("month", "overall", "pnl"))?.slice(0, 5) ?? [];
  return (
    <>
      <p className="px-4 pt-3 text-sm text-dim">Follow a trader to see what they do here. From the top of this month&rsquo;s leaderboard:</p>
      <ul className="divide-y divide-line/70">
        {rows.map((r) => {
          const name = traderName(r.userName, r.proxyWallet);
          return (
            <li key={r.proxyWallet} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar wallet={r.proxyWallet} image={r.profileImage} size={28} />
              <Link href={`/whales/${r.proxyWallet}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{name}</Link>
              <FollowButton wallet={r.proxyWallet} name={name} following={false} />
            </li>
          );
        })}
      </ul>
    </>
  );
}

async function SuggestedMarkets({ pro }: { pro: boolean }) {
  const rows = gateSignals((await loadSignals())?.signals ?? [], pro).visible.slice(0, 5);
  return (
    <>
      <p className="px-4 pt-3 text-sm text-dim">
        Track one side of a market to watch its price and the whales trading it. {rows.length > 0 ? "Strongest signals to start with:" : "Open any market and press Track."}
      </p>
      <ul className="divide-y divide-line/70">
        {rows.map((s) => (
          <li key={`${s.conditionId}:${s.outcome}`} className="flex items-center gap-3 px-4 py-2.5">
            <MarketImage src={s.icon} size={28} />
            <Link href={`/markets/${s.conditionId}?outcome=${encodeURIComponent(s.outcome)}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{s.title}</Link>
            <span className="font-mono text-sm tabular-nums">{cents(s.curPrice)}</span>
            <TrackButton conditionId={s.conditionId} outcome={s.outcome} title={s.title} tracking={false} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Activity({ d, pro }: { d: Dashboard; pro: boolean }) {
  const { items, hidden, since } = activityFeed(d, pro);
  return (
    <section aria-labelledby="activity" className={panel}>
      <div className="border-b border-line px-4 py-3">
        <h2 id="activity" className="font-semibold">Activity</h2>
        <p className="text-xs text-dim">
          Trades of ${FEED_MIN_USD} or more by your traders, and whale moves on your markets.{!pro && ` ${FREE_DELAY_HOURS}h delay on Free.`}
        </p>
      </div>
      {since && (
        <p className="border-b border-line px-4 py-2.5 text-sm">
          <b className="font-semibold">Since your last visit {ago((d.now - d.lastVisit!) / 60)} ago:</b>{" "}
          {since.trades === 0 ? "nothing new." : <>
            {since.trades}{since.more && "+"} new trade{since.trades === 1 ? "" : "s"} by {since.traders} trader{since.traders === 1 ? "" : "s"}.
            {since.biggest && <> Biggest: {traderName(since.biggest.name, since.biggest.wallet)} {since.biggest.side === "BUY" ? "bought" : "sold"} {usd(since.biggest.usd)} of {since.biggest.outcome}, {since.biggest.title ?? "unknown market"}.</>}
          </>}
        </p>
      )}
      {!pro && hidden > 0 && (
        <Link href="/pricing" className="block border-b border-line px-4 py-2.5 text-sm font-medium text-yes hover:bg-raised/60">
          {hidden} newer trade{hidden === 1 ? "" : "s"} in the last {FREE_DELAY_HOURS} hours. See them live with Pro
        </Link>
      )}
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-dim">Nothing to show yet.</p>
      ) : (
        <ul className="divide-y divide-line/60">
          {items.map((x, i) => (
            <li key={`${x.tx}:${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
              <span className="w-16 shrink-0 font-mono text-xs tabular-nums text-dim">{ago((d.now - x.ts) / 60)} ago</span>
              {since && x.ts > since.seenUpTo && <span className="rounded bg-accent/15 px-1.5 text-xs font-medium text-accent">New</span>}
              <Link href={`/whales/${x.wallet}`} className="max-w-40 truncate font-medium hover:underline">{traderName(x.name, x.wallet)}</Link>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className={`size-2.5 rounded-sm ${x.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                {x.side === "BUY" ? "bought" : "sold"} <Side outcome={x.outcome} />
              </span>
              <Link href={`/markets/${x.conditionId}?outcome=${encodeURIComponent(x.outcome)}`} className="min-w-0 basis-full truncate hover:underline md:flex-1 md:basis-0" title={x.title ?? ""}>
                {x.title ?? "Unknown market"}
              </Link>
              <span className="font-mono tabular-nums"><b className="font-semibold">{usd(x.usd)}</b> at {cents(x.price)}{x.fills > 1 && <span className="text-dim"> in {x.fills} trades</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function UserDashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [viewer, { error }] = await Promise.all([getViewer(), searchParams]);
  if (!viewer.user) redirect("/login?next=/dashboard");
  const max = followLimit(viewer.pro);
  const d = await loadDashboard(viewer.user.id, max);
  if (!d) return <Unavailable />;
  const full = error === "traders-full" ? "traders" : error === "markets-full" ? "markets" : null;

  return (
    <div className="space-y-4">
      {full && !viewer.pro && <UpsellBanner>Free follows up to {max} {full}. Remove one, or follow {PRO_FOLLOWS} with Pro and see their trades live.</UpsellBanner>}
      {full && viewer.pro && <p role="alert" className="text-sm text-no">You follow {max} {full} already. Remove one first.</p>}
      {error === "wallet" && <p role="alert" className="text-sm text-no">That isn&rsquo;t a wallet address. It starts with 0x and has 42 characters; a Polymarket profile link that contains one works too.</p>}
      {error === "price" && <p role="alert" className="text-sm text-no">Enter a price from 1 to 99 cents.</p>}
      {error === "price-now" && <p role="alert" className="text-sm text-no">That market is closed or already at that price. Pick another price.</p>}
      {error === "unavailable" && <p role="alert" className="text-sm text-no">Couldn&rsquo;t save that just now. Try again in a minute.</p>}

      <form action={followWhale} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="from" value="dashboard" />
        <label htmlFor="wallet" className="sr-only">Wallet address or Polymarket profile link</label>
        <input
          id="wallet" name="wallet" required autoComplete="off" spellCheck={false}
          placeholder="Follow any wallet, even your own: 0x…"
          className="h-9 w-full max-w-md rounded-lg border border-dim/55 bg-panel px-3 text-sm placeholder:text-dim focus:border-accent"
        />
        <button type="submit" className="inline-flex h-9 cursor-pointer items-center rounded-md border border-line px-4 text-sm font-semibold transition-colors duration-150 hover:bg-raised">Follow</button>
      </form>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={panel}>
          <PanelHead title="Your traders" count={d.traders.length} max={max} />
          {d.traders.length > 0 ? <Traders d={d} pro={viewer.pro} /> : <SuggestedTraders />}
        </section>
        <section className={panel}>
          <PanelHead title="Your markets" count={d.markets.length} max={max} />
          {d.markets.length > 0 ? <Markets d={d} pro={viewer.pro} /> : <SuggestedMarkets pro={viewer.pro} />}
        </section>
      </div>
      {d.traders.length + d.markets.length > 0 && <Activity d={d} pro={viewer.pro} />}
    </div>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <PageHeader title="Your dashboard" sub="The traders and markets you follow, in one place." />
      <Suspense fallback={<Skeleton />}>
        <UserDashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
