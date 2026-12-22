import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadFollows, loadMarket, loadSignals } from "@/lib/signals";
import { FREE_DELAY_HOURS, FREE_ROWS, gateSignals, getViewer, signalKey } from "@/lib/plan";
import { ago, cents, compact, label, pct, usd } from "@/lib/format";
import { LineChart } from "../../line-chart";
import { Legend } from "../../charts";
import { TrackButton } from "../../follow-buttons";
import { Avatar, MarketImage, More, Pills, Side, Skeleton, Stat, Unavailable, container, traderName } from "../../ui";

export const metadata: Metadata = { title: "Market", description: "Which top Polymarket traders hold this market and on which side." };

type Props = { params: Promise<{ conditionId: string }>; searchParams: Promise<{ outcome?: string }> };

const th = "px-3 py-2 font-medium";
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
  const movesHere = allMoves.filter((x) => x.outcome === selected.outcome);
  const holders = viewer.pro ? selected.holders : selected.holders.slice(0, FREE_ROWS);
  const moves = viewer.pro ? allMoves : allMoves.slice(0, FREE_ROWS);
  const follows = viewer.user ? await loadFollows(viewer.user.id) : null;
  const tracking = !!follows?.markets.some((x) => x.conditionId === m.conditionId && x.outcome === selected.outcome);
  const href = (o: string) => `/markets/${m.conditionId}?outcome=${encodeURIComponent(o)}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <MarketImage src={live?.signals.find((s) => s.conditionId === m.conditionId)?.icon ?? m.moves.find((x) => x.icon)?.icon} size={52} />
            <h1 className="text-2xl font-semibold tracking-tight">{m.title ?? "Unknown market"}</h1>
          </div>
          <p className="mt-1 text-sm text-dim">
            {selected.resolved ? `Resolved: ${selected.outcome} settled at ${cents(selected.finalPrice ?? 0)}` : m.closed ? "Trading closed, awaiting resolution" : "Open for trading"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {(!viewer.user || follows) && <TrackButton conditionId={m.conditionId} outcome={selected.outcome} title={m.title ?? "this market"} tracking={tracking} />}
        {m.eventSlug && (
          <a
            href={`https://polymarket.com/event/${m.eventSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85"
          >
            Trade on Polymarket ↗
          </a>
        )}
        </div>
      </div>

      <Pills
        label="Side"
        current={selected.outcome}
        href={href}
        options={m.outcomes.map((o): [string, string] => [o.outcome, `${o.outcome} ${o.history.at(-1) ? cents(o.history.at(-1)!.v) : ""}`])}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Price", price == null ? "n/a" : cents(price), "Payout per $1 share if it wins", ""],
          ["30-day move", price == null || !start ? "n/a" : pct((price - start) / start), start ? `From ${cents(start)}` : "", price != null && start ? tone(price - start) : ""],
          ["Whale signal", signal ? `${signal.traders.length} whales` : lockedSignal ? "Pro" : "None", signal ? `Conviction ${(signal.convictionScore ?? 0).toFixed(2)}, ${label(signal.market)}` : lockedSignal ? "A live signal on this market is Pro-only for now" : "No scored traders agree on this side", ""],
          ["Whale trades here", String(movesHere.length), `On ${selected.outcome}, last 30 days`, ""],
        ].map(([name, value, sub, t]) => <Stat key={name} name={name} value={value} sub={sub} tone={t} />)}
      </div>

      <section className="rounded-lg border border-line bg-panel p-4">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">{selected.outcome} price, last 30 days</h2>
            <p className="text-xs text-dim">Dots are trades by scored whales on this side, at the price they paid</p>
          </div>
          <Legend />
        </div>
        <LineChart
          points={selected.history}
          kind="cents"
          label={`${selected.outcome} price over 30 days`}
          markers={movesHere.map((x) => ({
            t: x.ts, v: x.price, side: x.side,
            label: `${traderName(x.username, x.wallet)} ${x.side === "BUY" ? "bought" : "sold"} ${usd(x.usd)} at ${cents(x.price)}`,
          }))}
        />
      </section>

      {signal && (
        <section className="rounded-lg border border-line bg-panel p-4">
          <h2 className="mb-2 font-semibold">Whales in the {selected.outcome} signal</h2>
          <ul className="flex flex-wrap gap-2">
            {signal.traders.map((t) => (
              <li key={t.wallet}>
                <Link href={`/whales/${t.wallet}`} className="inline-flex max-w-full flex-wrap items-center gap-x-2 rounded-md border border-line px-2.5 py-1 text-sm hover:bg-raised">
                  <Avatar wallet={t.wallet} size={20} />
                  <span className="break-all text-accent">{traderName(t.username, t.wallet)}</span>
                  <span className="font-mono text-xs text-dim">{usd(t.size * (price ?? 0))} @ {cents(t.avgPrice)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <caption className="border-b border-line px-3 py-2 text-left font-semibold">Top {selected.outcome} holders</caption>
            <thead>
              <tr className="border-b border-line text-xs text-dim">
                <th scope="col" className={`${th} text-left`}>Holder</th>
                <th scope="col" className={`${th} text-right`}>Shares</th>
                <th scope="col" className={`${th} text-right`}>Entry</th>
                <th scope="col" className={`${th} text-right`}>Value</th>
                <th scope="col" className={`${th} text-right`}>P&amp;L</th>
              </tr>
            </thead>
            <tbody>
              {holders.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No holders reported.</td></tr>}
              {holders.map((h) => (
                <tr key={h.wallet} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                  <td className="px-3 py-2">
                    <Link href={`/whales/${h.wallet}`} className="flex items-center gap-2.5 font-medium hover:underline"><Avatar wallet={h.wallet} size={24} />{traderName(h.name, h.wallet)}</Link>
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{compact(h.shares)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{h.avgPrice == null ? "n/a" : cents(h.avgPrice)}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{h.value == null ? "n/a" : usd(h.value)}</td>
                  <td className={`px-3 py-2 text-right font-mono tabular-nums ${tone(h.pnl)}`}>{h.pnl == null ? "n/a" : usd(h.pnl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <More hidden={selected.holders.length - holders.length} what="holders" />
        </section>

        <section className="relative overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <caption className="border-b border-line px-3 py-2 text-left font-semibold">
              Whale moves on this market{!viewer.pro && <span className="ml-3 font-normal text-dim">{FREE_DELAY_HOURS}h delay on Free</span>}
            </caption>
            <thead>
              <tr className="border-b border-line text-xs text-dim">
                <th scope="col" className={`${th} text-left`}>When</th>
                <th scope="col" className={`${th} text-left`}>Trader</th>
                <th scope="col" className={`${th} text-left`}>Action</th>
                <th scope="col" className={`${th} text-right`}>Price</th>
                <th scope="col" className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {moves.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-dim">No trades by scored whales recorded here.</td></tr>}
              {moves.map((x, i) => (
                <tr key={`${x.tx}:${i}`} className="border-b border-line/60 last:border-0 hover:bg-raised/60">
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-dim"><span className="font-mono">{ago((m.now - x.ts) / 60)}</span> ago</td>
                  <td className="px-3 py-2">
                    <Link href={`/whales/${x.wallet}`} className="flex items-center gap-2.5 font-medium hover:underline"><Avatar wallet={x.wallet} size={24} />{traderName(x.username, x.wallet)}</Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span aria-hidden className={`size-2.5 rounded-sm ${x.side === "BUY" ? "bg-buy" : "bg-sell"}`} />
                      {x.side === "BUY" ? "Bought" : "Sold"}
                    </span>{" "}
                    <Side outcome={x.outcome} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{cents(x.price)}</td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{usd(x.usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <More hidden={m.moves.length - moves.length} what="moves" />
        </section>
      </div>
    </div>
  );
}

export default function MarketPage(props: Props) {
  return (
    <div className={`${container} py-6`}>
      <Suspense fallback={<Skeleton />}>
        <Market {...props} />
      </Suspense>
    </div>
  );
}
