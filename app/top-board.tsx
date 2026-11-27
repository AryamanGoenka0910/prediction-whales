"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Signal } from "@/lib/signals";
import { cents, derive, label, usd } from "@/lib/format";
import { BadgeList, Side } from "./ui";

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

  const pill = (key: string, text: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={market === key}
      onClick={() => setMarket(key)}
      className={`relative h-8 cursor-pointer whitespace-nowrap rounded-md after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] active:bg-raised px-2.5 text-xs font-medium transition-colors duration-150 ${
        market === key ? "bg-accent/15 text-accent" : "text-dim hover:bg-raised hover:text-fg"
      }`}
    >
      {text}
    </button>
  );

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
                  <span><span className="font-mono tabular-nums">{r.whales}</span> whales</span>
                  <span className="font-mono tabular-nums">{usd(r.value)}</span>
                </div>
                <BadgeList badges={r.badges} />
              </div>
              <div className="w-16 shrink-0 text-right font-mono tabular-nums">
                <div className="text-sm font-semibold">{r.score.toFixed(2)}</div>
                <div aria-hidden className="mt-1 h-1 rounded-full bg-raised">
                  <div className="h-1 rounded-full bg-accent" style={{ width: `${maxScore ? (r.score / maxScore) * 100 : 0}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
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
