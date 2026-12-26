"use client";

import { useEffect, useRef, useState } from "react";
import { cents, usd } from "@/lib/format";

type Point = { t: number; v: number }; // t in unix seconds
type Marker = Point & { side: "BUY" | "SELL"; label: string };

const fmtTime = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", timeZone: "UTC" });
const fmtDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// One series over time with a readout: hover, touch, or arrow keys once focused (a slider to screen readers). Markers (whale buys/sells) sit on the line at their own price.
export function LineChart({ points, kind, markers = [], reference, color = "var(--color-accent)", height = 220, label }: {
  points: Point[]; kind: "usd" | "cents"; markers?: Marker[]; reference?: { v: number; label: string }; color?: string; height?: number; label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800); // server and first client render agree; then measured
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  if (points.length < 2) {
    return <p className="py-10 text-center text-sm text-dim">Not enough history to chart yet.</p>;
  }

  const fmt = kind === "usd" ? usd : cents;
  const pad = { l: 64, r: 12, t: 12, b: 26 };
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const shown = markers.filter((m) => m.t >= t0 && m.t <= t1);
  const values = [...points.map((p) => p.v), ...shown.map((m) => m.v), ...(reference ? [reference.v] : []), ...(kind === "usd" ? [0] : [])];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi === lo) { hi += 1; lo -= 1; }
  const span = hi - lo;
  lo -= span * 0.06;
  hi += span * 0.06;

  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0 || 1)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (height - pad.t - pad.b);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const ticks = [hi - (hi - lo) * 0.06, (hi + lo) / 2, lo + (hi - lo) * 0.06];
  const base = (kind === "usd" ? y(0) : height - pad.b).toFixed(1);
  const first = points[0].v;
  const last = points[points.length - 1].v;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - r.left - pad.l) / (width - pad.l - pad.r)) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i].t - t) < Math.abs(points[best].t - t)) best = i;
    setHover(best);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const end = points.length - 1, at = hover ?? end;
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageDown: at - 10, PageUp: at + 10, Home: 0, End: end }[e.key];
    if (to == null) return;
    e.preventDefault(); // or the page scrolls too
    setHover(Math.min(end, Math.max(0, to)));
  };
  const h = hover != null ? points[hover] : null;
  const now = h ?? points[points.length - 1];

  return (
    <div ref={box} className="relative w-full">
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMinYMin meet"
        role="slider"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={hover ?? points.length - 1}
        aria-valuetext={`${fmt(now.v)}, ${fmtTime.format(now.t * 1000)} UTC`}
        aria-label={`${label}: ${fmt(first)} on ${fmtDay.format(t0 * 1000)} to ${fmt(last)} on ${fmtDay.format(t1 * 1000)}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onFocus={() => setHover((i) => i ?? points.length - 1)}
        onBlur={() => setHover(null)}
        className="block touch-pan-y"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray="2 4" />
            <text x={pad.l - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-dim font-mono text-[11px]">{fmt(v)}</text>
          </g>
        ))}
        {kind === "usd" && lo < 0 && hi > 0 && (
          <line x1={pad.l} x2={width - pad.r} y1={y(0)} y2={y(0)} stroke="var(--color-dim)" strokeOpacity="0.6" />
        )}
        {[t0, (t0 + t1) / 2, t1].map((t, i) => (
          <text key={t} x={x(t)} y={height - 6} textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"} className="fill-dim text-[11px]">
            {fmtDay.format(t * 1000)}
          </text>
        ))}
        {/* filled to the floor for a price, to the zero line for dollars */}
        <path d={`${path}L${x(t1).toFixed(1)},${base}L${x(t0).toFixed(1)},${base}Z`} fill={color} fillOpacity="0.18" />
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {shown.map((m, i) => (
          <circle
            key={i}
            cx={x(m.t)}
            cy={y(m.v)}
            r="4"
            fill={m.side === "BUY" ? "var(--color-buy)" : "var(--color-sell)"}
            stroke="var(--color-panel)"
            strokeWidth="1"
          >
            <title>{m.label}</title>
          </circle>
        ))}
        {reference && (
          <g pointerEvents="none">
            <line x1={pad.l} x2={width - pad.r} y1={y(reference.v)} y2={y(reference.v)} stroke="var(--color-whale)" strokeDasharray="6 4" />
            <text
              x={pad.l + 6} y={y(reference.v) - 8}
              className="fill-whale text-xs font-medium" stroke="var(--color-panel)" strokeWidth="4" paintOrder="stroke"
            >
              {reference.label}
            </text>
          </g>
        )}
        {h && (
          <g pointerEvents="none">
            <line x1={x(h.t)} x2={x(h.t)} y1={pad.t} y2={height - pad.b} stroke="var(--color-dim)" strokeOpacity="0.5" />
            <circle cx={x(h.t)} cy={y(h.v)} r="4" fill={color} stroke="var(--color-panel)" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div
          className="pointer-events-none absolute top-1 rounded-md border border-line bg-raised px-2 py-1 text-xs shadow-lg"
          style={{ left: Math.min(Math.max(x(h.t) - 60, 0), width - 130) }}
        >
          <div className="text-dim">{fmtTime.format(h.t * 1000)} UTC</div>
          <div className="font-mono font-semibold tabular-nums">{fmt(h.v)}</div>
        </div>
      )}
    </div>
  );
}
