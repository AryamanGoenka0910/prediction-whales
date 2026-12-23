import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { loadFollows, loadMarket, loadSignals } from "@/lib/signals";
import { FREE_DELAY_HOURS, FREE_ROWS, gateSignals, getViewer, signalKey } from "@/lib/plan";
import { ago, cents, compact, label, pct, usd } from "@/lib/format";
import { LineChart } from "../../line-chart";
import { Legend, SplitBar } from "../../charts";
import { TrackButton } from "../../follow-buttons";
import { Avatar, KalshiPrice, MarketImage, More, Side, Skeleton, Unavailable, container, traderName } from "../../ui";

export const metadata: Metadata = { title: "Market", description: "Which top Polymarket traders hold this market and on which side." };

type Props = { params: Promise<{ conditionId: string }>; searchParams: Promise<{ outcome?: string }> };

const panel = "overflow-hidden rounded-lg border border-line bg-panel";
const th = "px-3 py-2.5 font-medium";
const scroller = "relative max-h-[640px] overflow-auto focus-visible:-outline-offset-2";
const thead = "sticky top-0 bg-panel text-xs text-dim shadow-[inset_0_-1px_0_var(--color-line)]";
const tone = (n: number | null) => (n == null ? "" : n >= 0 ? "text-yes" : "text-no");

async function Market({ params, searchParams }: Props) {
  const [{ conditionId }, { outcome: requested }] = await Promise.all([params, searchParams]);
  const [m, viewer, live] = await Promise.all([loadMarket(conditionId.toLowerCase()), getViewer(), loadSignals()]);
  if (m === "missing") notFound();
  if (!m) return <Unavailable />;

  // free: same delay as the Signals and Moves pages
  const freeKeys = new Set(gateSignals(live?.signals ?? [], false).visible.map(signalKey));
  const signals = viewer.pro ? m.signals : m.signals.filter((s) => freeKeys.has(signalKey({ conditionId: m.conditionId, outcome: s.outcome })));
  const lockedSignal = !viewer.pro && signals.length < m.signals.length;
  const allMoves = viewer.pro ? m.moves : m.moves.filter((x) => m.now - x.ts >= FREE_DELAY_HOURS * 3600);

  const selected = m.outcomes.find((o) => o.outcome === requested) ?? m.outcomes.find((o) => signals.some((s) => s.outcome === o.outcome)) ?? m.outcomes[0];
  const price = selected.history.at(-1)?.v ?? null;
  const start = selected.history[0]?.v ?? null;
  const signal = signals.find((s) => s.outcome === selected.outcome);
  // only beside a signal this viewer may see: on a locked one it would give the signal away
  const kalshi = signal && live?.signals.find((s) => s.conditionId === m.conditionId && s.outcome === selected.outcome)?.kalshi;
  const movesHere = allMoves.filter((x) => x.outcome === selected.outcome);
  const holders = viewer.pro ? selected.holders : selected.holders.slice(0, FREE_ROWS);
  const moves = viewer.pro ? allMoves : allMoves.slice(0, FREE_ROWS);
  const follows = viewer.user ? await loadFollows(viewer.user.id) : null;
  const tracking = !!follows?.markets.some((x) => x.conditionId === m.conditionId && x.outcome === selected.outcome);
  const href = (o: string) => `/markets/${m.conditionId}?outcome=${encodeURIComponent(o)}`;

  const change = price != null && start ? (price - start) / start : null;
  const whales = [...(signal?.traders ?? [])].sort((a, b) => b.size - a.size);
  const shares = whales.reduce((a, t) => a + t.size, 0);
  const entry = shares ? whales.reduce((a, t) => a + t.avgPrice * t.size, 0) / shares : null;
  const flow = (side: "BUY" | "SELL") => movesHere.reduce((a, x) => a + (x.side === side ? x.usd : 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <MarketImage src={live?.signals.find((s) => s.conditionId === m.conditionId)?.icon ?? m.moves.find((x) => x.icon)?.icon} size={56} />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{m.title ?? "Unknown market"}</h1>
            <p className="mt-1 text-sm text-dim">
              {selected.resolved ? `Resolved: ${selected.outcome} settled at ${cents(selected.finalPrice ?? 0)}` : m.closed ? "Trading closed, awaiting resolution" : "Open for trading"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(!viewer.user || follows) && <TrackButton conditionId={m.conditionId} outcome={selected.outcome} title={m.title ?? "this market"} tracking={tracking} quiet />}
          {m.eventSlug && (
            <a
              href={`https://polymarket.com/event/${m.eventSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 active:bg-brand/75"
            >
              Trade on Polymarket <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="price" className={panel}>
          <div className="flex flex-wrap items-start justify-between gap-4 p-4 md:p-5">
            <div>
              <h2 id="price" className="text-sm font-medium text-dim">{selected.outcome} price, last 30 days</h2>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
                <span className={`font-mono text-5xl font-semibold tabular-nums ${tone(change)}`}>{price == null ? "n/a" : cents(price)}</span>
                {change != null && (
                  <span className="text-sm text-dim"><span className={`font-mono font-semibold tabular-nums ${tone(change)}`}>{pct(change)}</span> from {cents(start!)}</span>
                )}
                {!m.closed && <KalshiPrice kalshi={kalshi} />}
              </p>
              <p className="mt-1 text-xs text-dim">Cost of a share that pays $1 if {selected.outcome} wins</p>
            </div>
            <nav aria-label="Side" className="flex max-w-full gap-1 rounded-lg border border-line bg-bg p-1">
              {m.outcomes.map((o) => {
                const active = o.outcome === selected.outcome;
                const last = o.history.at(-1);
                return (
                  <Link
                    key={o.outcome}
                    href={href(o.outcome)}
                    scroll={false}
                    aria-current={active ? "true" : undefined}
                    className={`flex h-10 min-w-0 items-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors duration-150 ${active ? (o.outcome === "Yes" ? "bg-yes text-accent-ink" : o.outcome === "No" ? "bg-no text-accent-ink" : "bg-accent text-accent-ink") : "text-dim hover:bg-raised/50 hover:text-fg"}`}
                  >
                    <span className="truncate">{o.outcome}</span>
                    {last && <span className="font-mono tabular-nums">{cents(last.v)}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="px-2 md:px-3">
            <LineChart
              points={selected.history}
              kind="cents"
              height={340}
              color={change == null ? undefined : change >= 0 ? "var(--color-yes)" : "var(--color-no)"}
              label={`${selected.outcome} price over 30 days`}
              reference={entry == null ? undefined : { v: entry, label: `Whale entry ${cents(entry)}` }}
              markers={movesHere.map((x) => ({
                t: x.ts, v: x.price, side: x.side,
                label: `${traderName(x.username, x.wallet)} ${x.side === "BUY" ? "bought" : "sold"} ${usd(x.usd)} at ${cents(x.price)}`,
              }))}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-4 pt-2 md:px-5">
            <p className="text-xs text-dim">Dots are trades by scored whales on this side, at the price they paid</p>
            <Legend />
          </div>
        </section>

        <section aria-labelledby="whales" className={panel}>
          <div className="p-4 md:p-5">
            <h2 id="whales" className={`text-lg font-semibold ${signal ? "text-whale" : ""}`}>
              {signal ? `${whales.length} whales hold ${selected.outcome}` : lockedSignal ? "Whale signal on Pro" : `No group signal on ${selected.outcome}`}
            </h2>
            {signal ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                {[
                  ["Combined position", price == null ? "n/a" : usd(shares * price), "text-whale"],
                  ["Average entry", entry == null ? "n/a" : cents(entry), "text-whale"],
                  ["Since entry", price == null || !entry ? "n/a" : pct((price - entry) / entry), price == null || !entry ? "" : tone(price - entry)],
                  [`Conviction, ${label(signal.market)}`, (signal.convictionScore ?? 0).toFixed(2), "text-whale"],
                ].map(([name, value, t]) => (
                  <div key={name}>
                    <dt className="text-xs text-dim">{name}</dt>
                    <dd className={`font-mono text-lg font-semibold tabular-nums ${t}`}>{value}</dd>
                  </div>
                ))}
              </dl>
            ) : lockedSignal ? (
              <p className="mt-1 text-sm text-dim">A live signal on this market is Pro-only for now. <Link href="/pricing" className="font-medium text-accent hover:underline">See Pro</Link></p>
            ) : (
              <p className="mt-1 text-sm text-dim">
                {selected.resolved || m.closed ? "Trading has ended, so there is no live signal." : "A signal needs at least 3 scored whales holding the same side."}
                {movesHere.length > 0 && " The trades below are from individual whales."}
              </p>
            )}
          </div>
          <div className="border-t border-line px-4 py-3.5 md:px-5">
            <p className="mb-2 text-sm"><b className="font-mono font-semibold tabular-nums">{movesHere.length}</b> whale trades on {selected.outcome}, last 30 days</p>
            <SplitBar buy={flow("BUY")} sell={flow("SELL")} />
            <p className="mt-1.5 flex justify-between text-xs text-dim">
              <span><span className="font-mono tabular-nums">{usd(flow("BUY"))}</span> bought</span>
              <span><span className="font-mono tabular-nums">{usd(flow("SELL"))}</span> sold</span>
            </p>
          </div>
          {whales.length > 0 && (
            <ul aria-label={`Whales in the ${selected.outcome} signal`} tabIndex={0} className="max-h-[245px] divide-y divide-line/60 overflow-y-auto border-t border-line focus-visible:-outline-offset-2">
              {whales.map((t) => (
                <li key={t.wallet}>
                  <Link href={`/whales/${t.wallet}`} className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-150 hover:bg-raised/60 focus-visible:-outline-offset-2 md:px-5">
                    <Avatar wallet={t.wallet} size={26} />
                    <span className="min-w-0 flex-1 truncate font-medium">{traderName(t.username, t.wallet)}</span>
                    <span className="text-right">
                      <span className="block font-mono font-semibold tabular-nums">{usd(t.size * (price ?? 0))}</span>
                      <span className="block text-xs text-dim">in at <span className="font-mono tabular-nums">{cents(t.avgPrice)}</span></span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <section aria-labelledby="holders" className={panel}>
          <h2 id="holders" className="border-b border-line px-3 py-3 font-semibold">Top {selected.outcome} holders</h2>
          <div role="region" aria-labelledby="holders" tabIndex={0} className={scroller}>
          <table aria-labelledby="holders" className="w-full border-collapse text-sm">
            <thead className={thead}>
              <tr>
                <th scope="col" className={`${th} text-left`}>Holder</th>
                <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Shares</th>
                <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Entry</th>
                <th scope="col" className={`${th} text-right`}>Value</th>
                <th scope="col" className={`${th} text-right`}>P&amp;L</th>
              </tr>
            </thead>
            <tbody>
              {holders.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No holders reported.</td></tr>}
              {holders.map((h) => (
                <tr key={h.wallet} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                  <td className="w-full max-w-0 px-3 py-2">
                    <Link href={`/whales/${h.wallet}`} className="flex items-center gap-2.5 font-medium hover:underline"><Avatar wallet={h.wallet} size={24} /><span className="truncate">{traderName(h.name, h.wallet)}</span></Link>
                  </td>
                  <td className="hidden px-3 py-2 text-right font-mono tabular-nums sm:table-cell">{compact(h.shares)}</td>
                  <td className="hidden px-3 py-2 text-right font-mono tabular-nums sm:table-cell">{h.avgPrice == null ? "n/a" : cents(h.avgPrice)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{h.value == null ? "n/a" : usd(h.value)}</td>
                  <td className={`px-3 py-2 text-right font-mono tabular-nums ${tone(h.pnl)}`}>{h.pnl == null ? "n/a" : usd(h.pnl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <More hidden={selected.holders.length - holders.length} what="holders" />
        </section>

        <section aria-labelledby="moves" className={panel}>
          <h2 id="moves" className="border-b border-line px-3 py-3 font-semibold">
            Whale moves on this market{!viewer.pro && <span className="ml-3 text-sm font-normal text-dim">{FREE_DELAY_HOURS}h delay on Free</span>}
          </h2>
          <div role="region" aria-labelledby="moves" tabIndex={0} className={scroller}>
          <table aria-labelledby="moves" className="w-full border-collapse text-sm">
            <thead className={thead}>
              <tr>
                <th scope="col" className={`${th} text-left`}>When</th>
                <th scope="col" className={`${th} text-left`}>Trader</th>
                <th scope="col" className={`${th} text-left`}>Action</th>
                <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Price</th>
                <th scope="col" className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {moves.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No trades by scored whales recorded here.</td></tr>}
              {moves.map((x, i) => (
                <tr key={`${x.tx}:${i}`} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-dim"><span className="font-mono">{ago((m.now - x.ts) / 60)}</span> ago</td>
                  <td className="w-full max-w-0 px-3 py-2">
                    <Link href={`/whales/${x.wallet}`} className="flex items-center gap-2.5 font-medium hover:underline"><Avatar wallet={x.wallet} size={24} /><span className="truncate">{traderName(x.username, x.wallet)}</span></Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span aria-hidden className={`size-2.5 rounded-sm ${x.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                      {x.side === "BUY" ? "Bought" : "Sold"}
                    </span>{" "}
                    <Side outcome={x.outcome} />
                  </td>
                  <td className="hidden px-3 py-2 text-right font-mono tabular-nums sm:table-cell">{cents(x.price)}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(x.usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <More hidden={m.moves.length - moves.length} what="moves" />
        </section>
      </div>
    </div>
  );
}

export default function MarketPage(props: Props) {
  return (
    <div className={`${container} py-6`}>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-14" />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-[520px]" /><Skeleton className="h-[520px]" /></div>
          </div>
        }
      >
        <Market {...props} />
      </Suspense>
    </div>
  );
}
