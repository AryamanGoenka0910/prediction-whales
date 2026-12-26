"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Signal } from "@/lib/signals";
import { cents, derive, label, pct, usd } from "@/lib/format";
import { Bar, EntryTrack } from "./charts";
import { BadgeList, CATEGORY_ICONS, CATEGORY_TONES, Side } from "./ui";

// Landing-page board: the strongest signals, switchable by market
export function TopBoard({ signals, total, pro, minutesAgo }: { signals: Signal[]; total: number; pro: boolean; minutesAgo: number | null }) {
  const [market, setMarket] = useState("all");

  const pool = useMemo(
    () => signals.map(derive).sort((a, b) => b.score - a.score),
    [signals]
  );
  const markets = useMemo(() => [...new Set(pool.map((r) => r.market))], [pool]);
  const rows = (market === "all" ? pool : pool.filter((r) => r.market === market)).slice(0, 6);
  const maxScore = Math.max(0, ...rows.map((r) => r.score));

  const pill = (key: string, text: string) => {
    const Icon = CATEGORY_ICONS[key];
    return (
    <button
      key={key}
      type="button"
      aria-pressed={market === key}
      onClick={() => setMarket(key)}
      className={`relative inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] active:bg-raised px-2.5 text-xs font-medium transition-colors duration-150 ${
        market === key ? "bg-raised text-fg ring-1 ring-line" : "text-dim hover:bg-raised hover:text-fg"
      }`}
    >
      {Icon && <Icon aria-hidden className={`size-3.5 ${CATEGORY_TONES[key] ?? "text-accent"}`} />}
      {text}
    </button>
    );
  };

  return (
    <div className="rounded-lg border border-line bg-panel">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="text-sm font-semibold">
          {pro ? "Top conviction now" : "Top conviction (4h delay)"}
        </div>
        <span role="status" className="text-xs text-dim">{minutesAgo == null ? "" : `Updated ${minutesAgo} min ago`}</span>
      </div>
      <div role="group" aria-label="Filter by market" className="flex gap-1 overflow-x-auto border-b border-line px-3 py-1.5">
        {pill("all", "All")}
        {markets.map((m) => pill(m, label(m)))}
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-dim">No signals yet. They appear after the next refresh.</p>
      ) : (
        <>
        <div className="flex items-end gap-3 border-b border-line px-4 py-2 text-xs text-dim">
          <span className="flex-1">Market</span>
          <span className="hidden w-24 shrink-0 text-right sm:block" title="How far the price has moved since whales bought. Gold line: their average entry. Dot: the price now.">Since whale entry</span>
          <span className="w-16 shrink-0 text-right" title="Sum of the whales' quality scores">Conviction</span>
        </div>
        <p className="sr-only">Since whale entry: how far the price has moved since whales bought. Conviction: the sum of the whales&rsquo; quality scores.</p>
        <ul>
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-center gap-3 border-b border-line/60 px-4 py-2.5 last:border-0">
              {r.icon ? (
                // eslint-disable-next-line @next/next/no-img-element -- icon hosts vary; 28px thumbnails need no optimizer
                <img src={r.icon} alt="" width={28} height={28} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} className="size-7 shrink-0 rounded bg-raised object-cover" />
              ) : (
                <span aria-hidden className="size-7 shrink-0 rounded bg-raised" />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium" title={r.title}>{r.title}</div>
                <div className="flex items-center gap-3 text-xs text-dim">
                  <Side outcome={r.outcome} />
                  <span className="font-mono tabular-nums">{cents(r.curPrice)}</span>
                  <span><span className="font-mono font-semibold tabular-nums text-whale">{r.whales}</span> whales</span>
                  <span className="font-mono tabular-nums">{usd(r.value)}</span>
                </div>
                <BadgeList badges={r.badges} />
              </div>
              <div className="hidden w-24 shrink-0 sm:block">
                <div className={`mb-1 text-right font-mono text-xs tabular-nums ${r.move >= 0 ? "text-yes" : "text-no"}`}>{pct(r.move)}</div>
                <EntryTrack entry={r.entry} price={r.curPrice} />
              </div>
              <div className="w-16 shrink-0 text-right font-mono tabular-nums">
                <div className="text-sm font-semibold text-whale">{r.score.toFixed(2)}</div>
                <Bar value={r.score} max={maxScore} className="bg-whale" />
              </div>
            </li>
          ))}
        </ul>
        </>
      )}

      <Link
        href={pro ? "/signals" : "/pricing"}
        className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-accent transition-colors duration-150 hover:bg-raised/60 active:bg-raised"
      >
        {pro ? `See all ${total} signals` : `See ${total} live signals with Pro`}
      </Link>
    </div>
  );
}
