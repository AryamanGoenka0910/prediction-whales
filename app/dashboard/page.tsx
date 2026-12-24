import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import { FEED_MIN_USD, activityFeed, tradeLane } from "@/lib/dashboard";
import { ago, cents, pct, usd } from "@/lib/format";
import { FREE_DELAY_HOURS, PRO_FOLLOWS, followLimit, gateSignals, getViewer } from "@/lib/plan";
import { loadDashboard, loadLeaderboard, loadSignals, type Dashboard } from "@/lib/signals";
import { EntryTrack, Legend, TradeLane } from "../charts";
import { followWhale, savePriceAlert } from "../account-actions";
import { FollowButton, TrackButton } from "../follow-buttons";
import { Avatar, MarketImage, Side, TableSkeleton, TradeList, Unavailable, UpsellBanner, container, traderName } from "../ui";

export const metadata: Metadata = { title: "Dashboard", description: "The traders and markets you follow, and what they did lately." };

const FEED_SHOWN = 8; // the rest of the feed opens on request, or a phone scrolls through seven screens of it
const panel = "overflow-hidden rounded-lg border border-line bg-panel";
const tone = (n: number | null) => (n == null || n === 0 ? "" : n > 0 ? "text-yes" : "text-no");
const changeTone = (n: number | null) => tone(n == null ? null : Math.round(n * 100)); // no colour on a change that shows as 0%
const signed = (n: number) => `${n > 0 ? "+" : ""}${usd(n)}`;

// Both watchlists share these columns, so their figures line up down the page
const cols = "grid grid-cols-3 gap-x-3 gap-y-2 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(9rem,0.6fr)_4.5rem_4.5rem_5.5rem_4rem] lg:items-center";
const first = "col-span-3 flex min-w-0 items-center gap-3 pr-16 lg:col-span-1 lg:pr-0";
const remove = "absolute right-4 top-2.5 lg:static lg:justify-self-end";

// One value in a row. Its name shows on small screens; on large ones the column heading carries it
function Cell({ name, children, className = "" }: { name: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="lg:text-right">
      <dt className="text-xs text-dim lg:sr-only">{name}</dt>
      <dd className={`font-mono text-sm font-semibold tabular-nums ${className}`}>{children}</dd>
    </div>
  );
}

function ListHead({ children }: { children: React.ReactNode }) {
  return <div aria-hidden className={`${cols} max-lg:hidden border-b border-line py-2 text-right text-xs text-dim`}>{children}</div>;
}

function PanelHead({ title, count, max, children }: { title: string; count: number; max: number; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5">
      <div className="flex items-baseline gap-2.5">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="text-xs text-dim"><span className="font-mono">{count}</span> of <span className="font-mono">{max}</span></span>
      </div>
      {children}
    </div>
  );
}

function FollowForm() {
  return (
    <form action={followWhale} className="flex min-w-0 flex-1 items-center justify-end gap-2 max-sm:basis-full">
      <input type="hidden" name="from" value="dashboard" />
      <label htmlFor="wallet" className="sr-only">Wallet address or Polymarket profile link</label>
      <input
        id="wallet" name="wallet" required autoComplete="off" spellCheck={false}
        placeholder="Follow any wallet, even your own: 0x…"
        className="h-9 w-full min-w-0 max-w-xs rounded-md border border-dim/55 bg-bg px-3 text-sm placeholder:text-dim focus:border-accent"
      />
      <button type="submit" className="inline-flex h-9 cursor-pointer items-center rounded-md border border-line px-3 text-sm font-semibold transition-colors duration-150 hover:bg-raised active:bg-line">Follow</button>
    </form>
  );
}

function Traders({ d, pro }: { d: Dashboard; pro: boolean }) {
  const visit = d.lastVisit == null ? null : 1 - (d.now - d.lastVisit) / 86_400;
  return (
    <>
      <ListHead>
        <span className="text-left">Trader</span>
        <span className="flex justify-between"><span>24h ago</span><span>Now</span></span>
        <span>Open</span><span>Win rate</span><span>30-day P&amp;L</span>
      </ListHead>
      <ul className="divide-y divide-line/60">
        {d.traders.map((t) => {
          const name = traderName(t.data?.name ?? null, t.wallet);
          const last = t.data?.trades.find((x) => pro || d.now - x.ts >= FREE_DELAY_HOURS * 3600);
          return (
            <li key={t.wallet} className={`${cols} relative py-2.5 transition-colors duration-150 hover:bg-raised/40`}>
              <div className={first}>
                <Avatar wallet={t.wallet} size={32} />
                <div className="min-w-0">
                  <Link href={`/whales/${t.wallet}`} className="block truncate text-sm font-medium hover:underline">{name}</Link>
                  <p className="truncate text-xs leading-5 text-dim" title={last?.title ?? undefined}>
                    {last ? <>{last.side === "BUY" ? "Bought" : "Sold"} {last.outcome} {ago((d.now - last.ts) / 60)} ago</> : "No recent trades"}
                  </p>
                </div>
              </div>
              {t.data ? (
                <>
                  <div className="max-lg:col-span-3">
                    <TradeLane {...tradeLane(t.data.trades, d.now, pro)} mark={visit != null && visit >= 0 ? visit : null} locked={pro ? 0 : FREE_DELAY_HOURS / 24} />
                  </div>
                  <dl className="contents">
                    <Cell name="Open positions" className="text-whale">{t.data.value == null ? "n/a" : usd(t.data.value)}</Cell>
                    <Cell name="Win rate">{t.winRate == null ? "n/a" : `${Math.round(t.winRate * 100)}%`}</Cell>
                    <Cell name="30-day P&L" className={tone(t.data.pnl30d)}>{t.data.pnl30d == null ? "n/a" : signed(t.data.pnl30d)}</Cell>
                  </dl>
                </>
              ) : <p className="col-span-3 text-sm text-dim lg:col-span-4">Couldn&rsquo;t load this trader just now.</p>}
              <div className={remove}><FollowButton wallet={t.wallet} name={name} following plain /></div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-dim">
        <Legend />
        <span>Bigger dot: more money.{visit != null && visit >= 0 && " Gold line: your last session."}</span>
        {!pro && <Link href="/pricing" className="underline hover:text-fg">Striped: the last {FREE_DELAY_HOURS} hours, live with Pro</Link>}
      </div>
    </>
  );
}

function PriceAlert({ m, title }: { m: Dashboard["markets"][number]; title: string }) {
  const small = "relative inline-flex h-7 cursor-pointer items-center rounded-md border border-line px-2 font-medium transition-colors duration-150 after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] hover:bg-raised";
  const id = `alert-${m.conditionId}-${m.outcome}`;
  const hidden = (
    <>
      <input type="hidden" name="conditionId" value={m.conditionId} />
      <input type="hidden" name="outcome" value={m.outcome} />
    </>
  );
  if (m.alert) return (
    <form action={savePriceAlert} className="flex items-center gap-2">
      {hidden}
      <span className="flex items-center gap-1.5 text-fg">
        <Bell aria-hidden className="size-3.5 text-accent" />
        <span>Alert when it {m.alert.above ? "rises" : "falls"} to <span className="font-mono">{cents(m.alert.target)}</span></span>
      </span>
      <button type="submit" aria-label={`Remove price alert, ${title}`} className={small}>Remove</button>
    </form>
  );
  return (
    <details className="group">
      <summary className="relative flex cursor-pointer list-none items-center gap-1.5 rounded after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] hover:text-fg group-open:text-fg [&::-webkit-details-marker]:hidden">
        <Bell aria-hidden className="size-3.5" />Set alert<span className="sr-only">, {title}</span>
      </summary>
      <form action={savePriceAlert} className="mt-1.5 flex items-center gap-1.5">
        {hidden}
        <label htmlFor={id}>Telegram me at</label>
        <input id={id} name="cents" type="number" min={1} max={99} step={1} required placeholder="60" className="h-7 w-14 rounded-md border border-dim/55 bg-bg px-2 font-mono text-fg placeholder:text-dim focus:border-accent" />
        <span aria-hidden>¢</span>
        <button type="submit" aria-label={`Set price alert, ${title}`} className={small}>Set</button>
      </form>
    </details>
  );
}

function Markets({ d, pro }: { d: Dashboard; pro: boolean }) {
  return (
    <>
      <ListHead>
        <span className="text-left">Market</span>
        <span className="flex justify-between font-mono"><span>0¢</span><span>50¢</span><span>100¢</span></span>
        <span>Price</span><span>24 hours</span><span>Since tracked</span>
      </ListHead>
      <ul className="divide-y divide-line/60">
        {d.markets.map((m) => {
          const price = m.data ? m.data.finalPrice ?? m.data.price : null;
          const change = (from: number | null | undefined) => (price == null || !from ? null : (price - from) / from);
          const day = m.data?.finalPrice != null ? null : change(m.data?.priceDayAgo), since = change(m.startPrice);
          const title = m.data?.title ?? "Unknown market";
          const open = m.data && !m.data.closed && m.data.finalPrice == null;
          return (
            <li key={`${m.conditionId}:${m.outcome}`} className={`${cols} relative py-3 transition-colors duration-150 hover:bg-raised/40`}>
              <div className={first}>
                <MarketImage src={m.icon} size={36} />
                <div className="min-w-0">
                  <Link href={`/markets/${m.conditionId}?outcome=${encodeURIComponent(m.outcome)}`} className="line-clamp-2 text-sm font-medium leading-snug hover:underline" title={title}>{title}</Link>
                  <div className="mt-1 flex flex-wrap items-start gap-x-3 gap-y-1.5 text-xs leading-5 text-dim">
                    <Side outcome={m.outcome} />
                    {d.telegram.enabled && open && pro && <PriceAlert m={m} title={title} />}
                  </div>
                </div>
              </div>
              {m.data ? (
                <>
                  <div className="max-lg:col-span-3">{price != null && m.startPrice != null && <EntryTrack entry={m.startPrice} price={price} verb="Tracked" />}</div>
                  <dl className="contents">
                    <Cell name={m.data.finalPrice != null ? "Settled at" : m.data.closed ? "Last price" : "Price"}>
                      {price == null ? "n/a" : cents(price)}
                      {!open && <span className="block font-sans text-xs font-normal text-dim max-lg:hidden">{m.data.finalPrice != null ? "settled" : "closed"}</span>}
                    </Cell>
                    <Cell name="24 hours" className={changeTone(day)}>{day == null ? "n/a" : pct(day)}</Cell>
                    <Cell name="Since tracked" className={changeTone(since)}>
                      {since == null ? "n/a" : pct(since)}
                      {m.startPrice != null && <span className="block text-xs font-normal text-dim"><span className="font-sans">from</span> {cents(m.startPrice)}</span>}
                    </Cell>
                  </dl>
                </>
              ) : <p className="col-span-3 text-sm text-dim lg:col-span-4">Couldn&rsquo;t load this market just now.</p>}
              <div className={remove}><TrackButton conditionId={m.conditionId} outcome={m.outcome} title={title} tracking plain /></div>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-dim">
        <span>Gold line: the price when you tracked it. Dot: the price now.</span>
        {d.telegram.enabled && pro && !d.telegram.linked && <Link href="/account" className="underline hover:text-fg">Connect Telegram to receive price alerts</Link>}
      </p>
    </>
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
              <Link href={`/whales/${r.proxyWallet}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{name}</Link>
              <FollowButton wallet={r.proxyWallet} name={name} following={false} quiet />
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
            <Link href={`/markets/${s.conditionId}?outcome=${encodeURIComponent(s.outcome)}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">{s.title}</Link>
            <span className="font-mono text-sm tabular-nums">{cents(s.curPrice)}</span>
            <TrackButton conditionId={s.conditionId} outcome={s.outcome} title={s.title} tracking={false} quiet />
          </li>
        ))}
      </ul>
    </>
  );
}

type Feed = ReturnType<typeof activityFeed>;

// What changed while they were away: the first thing the page says
function SinceLastVisit({ since }: { since: NonNullable<Feed["since"]> }) {
  const big = since.biggest;
  return (
    <>
      <p className="mt-2 text-lg">
        {since.trades === 0 ? "Nothing new" : <>
          <span className="font-semibold text-whale">{since.trades}{since.more && "+"} new trade{since.trades === 1 ? "" : "s"}</span> by {since.traders} trader{since.traders === 1 ? "" : "s"}
        </>} since your last session.
      </p>
      {big && (
        <p className="mt-1 max-w-3xl text-sm text-dim">
          Biggest: <Link href={`/whales/${big.wallet}`} className="font-medium text-whale hover:underline">{traderName(big.name, big.wallet)}</Link> {big.side === "BUY" ? "bought" : "sold"} <span className="font-mono text-fg">{usd(big.usd)}</span> of <span className="text-fg">{big.outcome}</span> in{" "}
          <Link href={`/markets/${big.conditionId}?outcome=${encodeURIComponent(big.outcome)}`} className="text-fg hover:underline">{big.title ? `“${big.title}”` : "an unknown market"}</Link>
        </p>
      )}
    </>
  );
}

function Activity({ d, pro, feed: { items, hidden, since } }: { d: Dashboard; pro: boolean; feed: Feed }) {
  const fresh = since ? items.filter((x) => x.ts > since.seenUpTo) : [];
  const earlier = items.slice(fresh.length);
  const list = (rows: Feed["items"]) => <TradeList items={rows.map((x) => ({ ...x, minutesAgo: (d.now - x.ts) / 60, who: { wallet: x.wallet, name: x.name } }))} />;
  const divider = "border-b border-line bg-raised/60 px-4 py-1.5 text-xs font-medium";
  return (
    <section aria-labelledby="activity" className={`${panel} flex flex-col xl:sticky xl:top-18 xl:max-h-[calc(100svh-6rem)]`}>
      <div className="border-b border-line px-4 py-2.5">
        <h2 id="activity" className="text-base font-semibold">Activity</h2>
        <p className="text-xs text-dim">
          Trades of ${FEED_MIN_USD} or more by your traders, and whale moves on your markets.{!pro && ` ${FREE_DELAY_HOURS}h delay on Free.`}
        </p>
      </div>
      {!pro && hidden > 0 && (
        <Link href="/pricing" className="block border-b border-line px-4 py-2.5 text-sm font-medium text-yes hover:bg-raised/60">
          {hidden} newer trade{hidden === 1 ? "" : "s"} in the last {FREE_DELAY_HOURS} hours. See them live with Pro
        </Link>
      )}
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-dim">Nothing to show yet.</p>
      ) : (
        <div className="min-h-0 xl:overflow-y-auto">
          {fresh.length > 0 && <><h3 className={divider}>New since your last session</h3>{list(fresh.slice(0, FEED_SHOWN))}</>}
          {fresh.length > 0 && fresh.length < FEED_SHOWN && earlier.length > 0 && <h3 className={`${divider} border-t text-dim`}>Earlier</h3>}
          {fresh.length < FEED_SHOWN && list(earlier.slice(0, FEED_SHOWN - fresh.length))}
          {items.length > FEED_SHOWN && (
            <details className="group border-t border-line/60">
              <summary className="flex h-11 cursor-pointer list-none items-center justify-center text-sm font-medium text-accent hover:bg-raised/60 group-open:hidden [&::-webkit-details-marker]:hidden">Show {items.length - FEED_SHOWN} more trades</summary>
              {fresh.length > FEED_SHOWN && list(fresh.slice(FEED_SHOWN))}
              {fresh.length >= FEED_SHOWN && earlier.length > 0 && <h3 className={`${divider} border-t text-dim`}>Earlier</h3>}
              {list(earlier.slice(Math.max(0, FEED_SHOWN - fresh.length)))}
            </details>
          )}
        </div>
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
  const following = d.traders.length + d.markets.length > 0;
  const feed = activityFeed(d, viewer.pro);
  const full = error === "traders-full" ? "traders" : error === "markets-full" ? "markets" : null;

  return (
    <div className="space-y-4">
      <div className="mb-5">
        {following && feed.since ? <SinceLastVisit since={feed.since} /> : <p className="mt-1 text-sm text-dim">The traders and markets you follow, in one place.</p>}
      </div>
      {full && !viewer.pro && <UpsellBanner>Free follows up to {max} {full}. Remove one, or follow {PRO_FOLLOWS} with Pro and see their trades live.</UpsellBanner>}
      {!full && !viewer.pro && d.telegram.enabled && <UpsellBanner>Get Telegram alerts with Pro: new signals, trades by the traders you follow, and your price targets.</UpsellBanner>}
      {full && viewer.pro && <p role="alert" className="text-sm text-no">You follow {max} {full} already. Remove one first.</p>}
      {error === "wallet" && <p role="alert" className="text-sm text-no">That isn&rsquo;t a wallet address. It starts with 0x and has 42 characters; a Polymarket profile link that contains one works too.</p>}
      {error === "price" && <p role="alert" className="text-sm text-no">Enter a price from 1 to 99 cents.</p>}
      {error === "price-now" && <p role="alert" className="text-sm text-no">That market is closed or already at that price. Pick another price.</p>}
      {error === "unavailable" && <p role="alert" className="text-sm text-no">Couldn&rsquo;t save that just now. Try again in a minute.</p>}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-4 ${following ? "xl:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
        <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-4 ${following ? "" : "lg:grid-cols-2"}`}>
          <section className={panel}>
            <PanelHead title="Your markets" count={d.markets.length} max={max} />
            {d.markets.length > 0 ? <Markets d={d} pro={viewer.pro} /> : <SuggestedMarkets pro={viewer.pro} />}
          </section>
          <section className={panel}>
            <PanelHead title="Your traders" count={d.traders.length} max={max}><FollowForm /></PanelHead>
            {d.traders.length > 0 ? <Traders d={d} pro={viewer.pro} /> : <SuggestedTraders />}
          </section>
        </div>
        {following && <Activity d={d} pro={viewer.pro} feed={feed} />}
      </div>
    </div>
  );
}

export default function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <div className={`${container} py-6`}>
      <h1 className="text-2xl font-semibold tracking-tight">Your dashboard</h1>
      <Suspense fallback={<div className="mt-5"><TableSkeleton strip={false} /></div>}>
        <UserDashboard searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
