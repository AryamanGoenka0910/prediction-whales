// Small charts in plain HTML/SVG. No hooks, so usable from server and client components.
// Buy is blue and sell is red everywhere (validated as a colour-blind-safe pair on this surface);
// every chart also labels its values in text, so colour is never the only cue.
import { cents, usd } from "@/lib/format";

export function Legend() {
  return (
    <div className="flex items-center gap-4 text-xs text-dim">
      <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-buy" />Bought</span>
      <span className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-sm bg-sell" />Sold</span>
    </div>
  );
}

// Share of buying vs selling, as one bar with a gap between the two parts
export function SplitBar({ buy, sell, className = "h-2" }: { buy: number; sell: number; className?: string }) {
  const total = buy + sell;
  if (!total) return <div aria-hidden className={`rounded-full bg-raised ${className}`} />;
  return (
    <div
      role="img"
      aria-label={`${usd(buy)} bought, ${usd(sell)} sold`}
      title={`${usd(buy)} bought, ${usd(sell)} sold`}
      className={`flex gap-0.5 overflow-hidden rounded-full ${className}`}
    >
      {buy > 0 && <div className="bg-buy" style={{ width: `${(buy / total) * 100}%` }} />}
      {sell > 0 && <div className="bg-sell" style={{ width: `${(sell / total) * 100}%` }} />}
    </div>
  );
}

// Price over recent snapshots. One series, so no legend; the tooltip gives the endpoints.
export function Sparkline({ values, width = 72, height = 24 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span aria-hidden className="inline-block" style={{ width, height }} />;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pad = 3;
  const x = (i: number) => pad + (i / (values.length - 1)) * (width - pad * 2);
  const y = (v: number) => height - pad - ((v - min) / span) * (height - pad * 2);
  const first = values[0];
  const last = values[values.length - 1];
  const text = `${cents(first)} to ${cents(last)} over the last ${values.length} refreshes`;
  return (
    <svg role="img" aria-label={`Price trend: ${text}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
      <title>{text}</title>
      <polyline
        points={values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={x(values.length - 1)} cy={y(last)} r="2.5" fill="var(--color-accent)" stroke="var(--color-panel)" strokeWidth="1.5" />
    </svg>
  );
}

// How a row's value compares with the largest in its table
export function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  return (
    <div aria-hidden className="mt-1 h-1 w-full rounded-full bg-raised">
      <div className={`h-1 rounded-full ${className}`} style={{ width: `${max && value > 0 ? Math.max(4, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

// Where the whales got in (tick) and where the price is now (dot), on the full 0 to 100¢ scale
export function EntryTrack({ entry, price, verb = "Whales entered" }: { entry: number; price: number; verb?: string }) {
  const at = (v: number) => `${Math.min(1, Math.max(0, v)) * 100}%`;
  const text = `${verb} at ${cents(entry)}, now ${cents(price)}`;
  return (
    <div role="img" aria-label={text} title={text} className="relative h-3 w-full">
      <span className="absolute inset-x-0 top-1 h-1 rounded-full bg-raised" />
      <span
        className={`absolute top-1 h-1 ${price >= entry ? "bg-yes/60" : "bg-no/60"}`}
        style={{ left: at(Math.min(entry, price)), right: `calc(100% - ${at(Math.max(entry, price))})` }}
      />
      <span className="absolute top-0 h-3 w-0.5 -translate-x-1/2 rounded-full bg-whale" style={{ left: at(entry) }} />
      <span className={`absolute top-0.5 size-2 -translate-x-1/2 rounded-full ${price >= entry ? "bg-yes" : "bg-no"}`} style={{ left: at(price) }} />
    </div>
  );
}

// One trader's trades over the last 24 hours, now at the right: bigger dots for more money, a gold tick at `mark`.
// `locked`: the share at the right end that this viewer can't see yet, hatched.
export function TradeLane({ from, dots, mark, locked }: { from: number; dots: { at: number; side: "BUY" | "SELL"; usd: number }[]; mark: number | null; locked: number }) {
  const sum = (side: string) => usd(dots.reduce((a, d) => (d.side === side ? a + d.usd : a), 0));
  const text = dots.length ? `Last 24 hours: ${sum("BUY")} bought, ${sum("SELL")} sold` : "No trades to show in the last 24 hours";
  return (
    <div role="img" aria-label={text} title={text} className="relative h-4 w-full">
      <span className="absolute right-0 top-1.5 h-1 rounded-full bg-raised" style={{ left: `${from * 100}%` }} />
      {locked > 0 && <span className="absolute inset-y-0 right-0 rounded-sm bg-[repeating-linear-gradient(135deg,var(--color-line)_0_2px,transparent_2px_6px)]" style={{ width: `${locked * 100}%` }} />}
      {mark != null && <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-whale" style={{ left: `${mark * 100}%` }} />}
      {dots.map((d, i) => (
        <span
          key={i}
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-80 ${d.usd >= 100_000 ? "size-4" : d.usd >= 10_000 ? "size-3" : d.usd >= 1000 ? "size-2" : "size-1.5"} ${d.side === "BUY" ? "bg-buy" : "bg-sell"}`}
          style={{ left: `${d.at * 100}%` }}
        />
      ))}
    </div>
  );
}

// The chart's numbers as a table, for anyone who can't hover: keyboards, phones and screen readers
function Numbers({ name, head, rows }: { name: string; head: string[]; rows: string[][] }) {
  return (
    <details className="mt-3 text-xs">
      <summary className="w-fit cursor-pointer rounded py-2 text-dim hover:text-fg">Show the numbers</summary>
      <div role="group" aria-label={name} tabIndex={0} className="relative mt-1 max-h-72 overflow-auto rounded border border-line">
        <table className="w-full whitespace-nowrap text-right tabular-nums">
          <caption className="sr-only">{name}</caption>
          <thead className="sticky top-0 bg-raised">
            <tr>{head.map((h, i) => <th key={h} scope="col" className={`px-3 py-1.5 font-medium ${i ? "" : "text-left"}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(([first, ...rest]) => (
              <tr key={first} className="border-t border-line/60">
                <th scope="row" className="px-3 py-1.5 text-left font-normal text-dim">{first}</th>
                {rest.map((v, i) => <td key={i} className="px-3 py-1.5 font-mono">{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// Buying above the baseline, selling below, one column per time bucket. One shared scale.
export function FlowColumns({ buckets }: { buckets: { label: string; tick: string | null; buyUsd: number; sellUsd: number }[] }) {
  const maxBuy = Math.max(1, ...buckets.map((b) => b.buyUsd));
  const maxSell = Math.max(1, ...buckets.map((b) => b.sellUsd));
  // each half gets height in proportion to its own peak, so both share one dollar scale
  const share = (maxBuy / (maxBuy + maxSell)) * 100;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-dim">
        <span><span className="font-mono tabular-nums">{usd(maxBuy)}</span> bought</span>
      </div>
      <div role="img" aria-label="Column chart of money bought and sold over time. The numbers are in the table below." className="flex h-64 items-stretch gap-1 lg:h-96 border-y border-line/60">
        {buckets.map((b) => (
          <div
            key={b.label}
            title={`${b.label}: ${usd(b.buyUsd)} bought, ${usd(b.sellUsd)} sold`}
            className="group flex min-w-0 flex-1 flex-col hover:bg-raised"
          >
            <div className="flex items-end border-b border-line" style={{ height: `${share}%` }}>
              <div className="w-full rounded-t-sm bg-buy group-hover:opacity-80" style={{ height: `${(b.buyUsd / maxBuy) * 100}%` }} />
            </div>
            <div className="flex items-start" style={{ height: `${100 - share}%` }}>
              <div className="w-full rounded-b-sm bg-sell group-hover:opacity-80" style={{ height: `${(b.sellUsd / maxSell) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-dim">
        <span><span className="font-mono tabular-nums">{usd(maxSell)}</span> sold</span>
      </div>
      <div aria-hidden className="mt-1 flex gap-1 text-xs text-dim">
        {buckets.map((b) => (
          <div key={b.label} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">{b.tick}</div>
        ))}
      </div>
      <Numbers name="Money bought and sold over time" head={["When", "Bought", "Sold"]} rows={buckets.map((b) => [b.label, usd(b.buyUsd), usd(b.sellUsd)])} />
    </div>
  );
}

// Whale gold, dark for few trades and full for many
const HEAT = [...["32% 0.05", "45% 0.08", "58% 0.11", "70% 0.13"].map((lc) => `oklch(from var(--color-whale) ${lc} h)`), "var(--color-whale)"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function ActivityGrid({ cells }: { cells: { dow: number; hour: number; trades: number; usd: number }[] }) {
  const max = Math.max(1, ...cells.map((c) => c.trades));
  const at = new Map(cells.map((c) => [`${c.dow}:${c.hour}`, c]));
  return (
    <div>
      <div role="group" aria-label="Activity chart" tabIndex={0} className="relative overflow-x-auto">
        <div role="img" aria-label="Trades by weekday and hour. The numbers are in the table below." className="grid min-w-[640px] gap-0.5" style={{ gridTemplateColumns: "2.5rem repeat(24, minmax(0, 1fr))" }}>
          <span />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} className="text-center font-mono text-xs text-dim">{h % 3 === 0 ? String(h).padStart(2, "0") : ""}</span>
          ))}
          {DAYS.map((d, dow) => (
            <div key={d} className="contents">
              <span className="text-xs leading-5 text-dim">{d}</span>
              {Array.from({ length: 24 }, (_, hour) => {
                const c = at.get(`${dow}:${hour}`);
                const step = c ? Math.min(HEAT.length - 1, Math.floor((c.trades / max) * HEAT.length)) : -1;
                return (
                  <div
                    key={hour}
                    title={`${d} ${String(hour).padStart(2, "0")}:00 UTC: ${c ? `${c.trades} trades, ${usd(c.usd)}` : "no trades"}`}
                    className="h-5 rounded-sm bg-raised"
                    style={step >= 0 ? { background: HEAT[step] } : undefined}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-dim">
        Fewer
        {HEAT.map((c) => <span key={c} aria-hidden className="size-3 rounded-sm" style={{ background: c }} />)}
        More trades
      </div>
      <Numbers
        name="Trades and money traded by hour (UTC) and weekday" head={["Hour", ...DAYS]}
        rows={Array.from({ length: 24 }, (_, hour) => [
          `${String(hour).padStart(2, "0")}:00`,
          ...DAYS.map((_, dow) => { const c = at.get(`${dow}:${hour}`); return c ? `${c.trades} (${usd(c.usd)})` : "0"; }),
        ])}
      />
    </div>
  );
}
