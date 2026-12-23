// Shared presentational pieces. No hooks, so usable from server and client components.
import Link from "next/link";
import { ago, cents, label, usd } from "@/lib/format";
import type { Signal } from "@/lib/signals";
import {
  Bitcoin, ChartCandlestick, ChevronDown, Landmark, LayoutGrid, Mic, Search, TrendingUp, Trophy, Vote,
  type LucideIcon,
} from "lucide-react";

export const container = "mx-auto w-full max-w-[1400px] px-4 md:px-6";

// Lives here, not in nav.tsx: a "use client" file cannot export data to the server layout
// The main tabs; a tab with several pages shows them as sub-tabs above the page title
export const LINKS: { label: string; pages: [href: string, label: string][] }[] = [
  { label: "Dashboard", pages: [["/dashboard", "Dashboard"]] },
  { label: "Signals", pages: [["/signals", "Live signals"], ["/track-record", "Track record"]] },
  { label: "Activity", pages: [["/moves", "Whale moves"], ["/analytics", "Analytics"]] },
  { label: "Traders", pages: [["/leaderboard", "Leaderboard"], ["/whales", "Whales in signals"]] },
  { label: "Plans", pages: [["/pricing", "Plans"]] },
];

export function Side({ outcome }: { outcome: string }) {
  const tone =
    outcome === "Yes" ? "bg-yes/15 text-yes" : outcome === "No" ? "bg-no/15 text-no" : "bg-accent/15 text-accent";
  return (
    <span className={`inline-block max-w-[9rem] truncate rounded px-1.5 py-0.5 align-middle text-xs font-semibold ${tone}`}>
      {outcome}
    </span>
  );
}

export function PageHeader({ title, sub, path }: { title: string; sub: string; path?: string }) {
  const group = LINKS.find((l) => l.pages.some(([href]) => href === path));
  return (
    <div className="mb-5">
      {group && path && <div className="mb-5"><Tabs label={group.label} options={group.pages} current={path} href={(v) => v} /></div>}
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm text-dim">{sub}</p>
    </div>
  );
}

// The same bet's price on Kalshi
export function KalshiPrice({ kalshi, className = "" }: { kalshi: Signal["kalshi"]; className?: string }) {
  if (!kalshi) return null;
  const exact = kalshi.quality === "exact";
  return (
    <a
      href={kalshi.url}
      target="_blank"
      rel="noopener noreferrer"
      title={exact ? "The same bet on Kalshi" : "A similar Kalshi market: the deadline or price source differs slightly"}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded bg-accent/15 px-1.5 py-0.5 text-xs font-medium text-accent hover:underline ${className}`}
    >
      Kalshi <span className="font-mono tabular-nums">{!exact && "≈"}{cents(kalshi.price)}</span>
      <span className="sr-only">{exact ? "" : ", similar bet"} (opens in a new tab)</span>
    </a>
  );
}

export function Unavailable() {
  return (
    <div role="alert" className="rounded-lg border border-line bg-panel p-6 text-sm">
      <p className="font-semibold">Signals are unavailable right now.</p>
      <p className="mt-1 text-dim">The signals service did not respond. Reload in a minute.</p>
    </div>
  );
}

export function Skeleton({ className = "h-[480px]" }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={`motion-safe:animate-pulse rounded-lg border border-line bg-panel ${className}`}
    />
  );
}

// Grey bar where one value is still loading
export function Pulse({ className = "h-4 w-12" }: { className?: string }) {
  return (
    <span className={`rounded bg-line align-middle motion-safe:animate-pulse inline-block ${className}`}>
      <span className="sr-only">Loading</span>
    </span>
  );
}

// The shape of a figure strip over a table, while a page's data loads
export function TableSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-3">
      <div aria-hidden className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 bg-panel px-4 py-3.5">
            <Pulse className="h-4 w-20" />
            <Pulse className="h-7 w-24" />
          </div>
        ))}
      </div>
      <div aria-hidden className="divide-y divide-line/60 rounded-lg border border-line bg-panel">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Pulse className="size-9 shrink-0" />
            <Pulse className="h-4 w-40 max-w-[40%]" />
            <Pulse className="ml-auto h-4 w-16" />
            <Pulse className="h-4 w-16 max-md:hidden" />
            <Pulse className="h-4 w-32 max-lg:hidden" />
            <Pulse className="h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

// Polymarket returns the wallet as the name for users without a handle
// (Polymarket sometimes returns it without the 0x)
export const traderName = (username: string | null, wallet: string) =>
  // also "<wallet>-<timestamp>", Polymarket's default name for accounts that never set one
  username && !/^(0x)?[0-9a-f]{40}(-\d+)?$/i.test(username) ? username : `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;

// ─── Controls ─────────────────────────────────────────────────────────────────

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  all: LayoutGrid, overall: LayoutGrid, crypto: Bitcoin, politics: Landmark, elections: Vote,
  sports: Trophy, economics: TrendingUp, finance: ChartCandlestick, mentions: Mic,
};

export const CATEGORY_TONES: Record<string, string> = {
  crypto: "text-cat-crypto", politics: "text-cat-politics", elections: "text-cat-elections", sports: "text-cat-sports",
  economics: "text-cat-money", finance: "text-cat-money", mentions: "text-cat-mentions",
};

// Category name in its own colour, with its icon
export function Category({ market }: { market: string }) {
  const Icon = CATEGORY_ICONS[market];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${CATEGORY_TONES[market] ?? "text-dim"}`}>
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {label(market)}
    </span>
  );
}

export type SegOption = { value: string; label: string; icon?: LucideIcon; tone?: string; count?: number };

// A row of chips where one is selected. With `href` each chip is a link (filters kept in the URL,
// usable from server pages); with `onChange` it is a button group for client-side filters.
export function Segmented({ label, options, value, href, onChange }: {
  label: string; options: SegOption[]; value: string; href?: (v: string) => string; onChange?: (v: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-panel p-1">
      {options.map(({ value: v, label: text, icon: Icon, tone, count }) => {
        const active = v === value;
        const cls = `flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
          active ? "bg-raised text-fg ring-1 ring-line" : "text-dim hover:bg-raised/50 hover:text-fg"
        }`;
        const body = (
          <>
            {Icon && <Icon aria-hidden className={`size-4 ${tone ?? (active ? "text-accent" : "")}`} />}
            {text}
            {count != null && <span className="font-mono text-xs tabular-nums opacity-70">{count}</span>}
          </>
        );
        return href ? (
          <Link key={v} href={href(v)} aria-current={active ? "true" : undefined} className={cls}>{body}</Link>
        ) : (
          <button key={v} type="button" aria-pressed={active} onClick={() => onChange?.(v)} className={cls}>{body}</button>
        );
      })}
    </div>
  );
}

// Filter that lives in the URL, as link chips (kept for existing callers)
export function Pills({ label, options, current, href }: {
  label: string; options: [string, string][]; current: string; href: (value: string) => string;
}) {
  return <Segmented label={label} value={current} href={href} options={options.map(([value, text]) => ({ value, label: text }))} />;
}

export function Select({ label, value, onChange, options, icon: Icon }: {
  label: string; value: string; onChange: (value: string) => void; options: [string, string][]; icon?: LucideIcon;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-dim">
      {label}
      <span className="relative">
        {Icon && <Icon aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-dim" />}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-9 cursor-pointer appearance-none rounded-lg border border-dim/55 bg-panel pr-8 text-sm font-medium text-fg transition-colors duration-150 hover:border-dim ${Icon ? "pl-8" : "pl-3"}`}
        >
          {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
      </span>
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex h-9 cursor-pointer items-center gap-2.5 text-sm">
      <span className={`relative h-5 w-9 rounded-full transition-colors duration-150 ${checked ? "bg-brand" : "bg-raised ring-1 ring-line"}`}>
        <span className={`absolute left-0 top-0.5 size-4 rounded-full transition-transform duration-150 ${checked ? "translate-x-4.5 bg-white" : "translate-x-0.5 bg-dim"}`} />
      </span>
      {label}
    </button>
  );
}

export function SearchBox({ value, onChange, placeholder, className = "w-64" }: {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string;
}) {
  return (
    <label className="relative block min-w-0 max-w-full">
      <span className="sr-only">{placeholder}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dim" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`h-9 max-w-full rounded-lg border border-dim/55 bg-panel pl-9 pr-3 text-sm placeholder:text-dim focus:border-accent ${className}`}
      />
    </label>
  );
}

// ─── Signal badges ────────────────────────────────────────────────────────────

const BADGES: Record<string, { text: string; hint: string; tone: string }> = {
  new:      { text: "New",               hint: "First flagged in the last 6 hours", tone: "border-accent/40 text-accent" },
  adding:   { text: "Whales adding",     hint: "More whales than 24 hours ago, or its whales bought in the last 24 hours", tone: "border-buy/50 text-buy" },
  exiting:  { text: "Whales exiting",    hint: "Its whales sold in the last 24 hours", tone: "border-sell/50 text-sell" },
  discount: { text: "Below whale entry", hint: "Price is at least 3% under what the whales paid on average", tone: "border-yes/40 text-yes" },
};

export function BadgeList({ badges }: { badges: string[] }) {
  if (badges.length === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {badges.map((b) => (
        <span key={b} title={BADGES[b]?.hint} className={`rounded border px-1.5 text-[11px] font-medium leading-4 ${BADGES[b]?.tone ?? ""}`}>
          {BADGES[b]?.text ?? b}
        </span>
      ))}
    </span>
  );
}

// ─── Pro gating ───────────────────────────────────────────────────────────────

export function UpsellBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-yes/40 bg-yes/10 px-4 py-3 text-sm">
      <p>{children}</p>
      <Link href="/pricing" className="inline-flex h-8 shrink-0 items-center rounded-md bg-brand px-3 font-semibold text-white transition-colors duration-150 hover:bg-brand/85">
        Go Pro
      </Link>
    </div>
  );
}

export function CsvButton({ pro, onClick }: { pro: boolean; onClick: () => void }) {
  const cls = "flex h-10 shrink-0 items-center rounded-md border border-line px-3 text-sm font-medium transition-colors duration-150 hover:bg-raised md:h-8";
  if (!pro) return <Link href="/pricing" className={`${cls} text-dim`} title="CSV export is a Pro feature">CSV (Pro)</Link>;
  return <button type="button" onClick={onClick} className={`${cls} cursor-pointer`}>Export CSV</button>;
}

// ─── Shared blocks ────────────────────────────────────────────────────────────

// Several figures in one panel, divided by hairlines; children sit in a full-width row under them
export function StatStrip({ items, children }: { items: { name: string; value: string; sub: string; tone?: string }[]; children?: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-panel">
      <dl className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
        {items.map((s) => (
          <div key={s.name} className="bg-panel px-4 py-3.5">
            <dt className="text-xs font-medium text-dim">{s.name}</dt>
            <dd className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${s.tone ?? ""}`}>{s.value}</dd>
            <dd className="mt-0.5 line-clamp-2 text-xs text-dim">{s.sub}</dd>
          </div>
        ))}
      </dl>
      {children && <div className="border-t border-line px-4 py-3">{children}</div>}
    </div>
  );
}

// ─── Trades ───────────────────────────────────────────────────────────────────

export function Action({ side }: { side: "BUY" | "SELL" }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-fg">
      <span aria-hidden className={`size-2.5 rounded-sm ${side === "BUY" ? "bg-buy" : "bg-sell"}`} />
      {side === "BUY" ? "Bought" : "Sold"}
    </span>
  );
}

export type TradeItem = {
  tx: string; conditionId: string; outcome: string; side: "BUY" | "SELL"; title: string | null; icon?: string | null;
  price: number; usd: number; minutesAgo: number; who?: { wallet: string; name: string | null }; fills?: number; isNew?: boolean;
};

// Trades as two-line rows: fits a phone or a narrow panel without scrolling sideways
export function TradeList({ items }: { items: TradeItem[] }) {
  return (
    <ul className="divide-y divide-line/60">
      {items.map((x, i) => (
        <li key={`${x.tx}:${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-150 hover:bg-raised/60">
          <MarketImage src={x.icon} size={32} />
          <div className="min-w-0 flex-1">
            <Link href={`/markets/${x.conditionId}?outcome=${encodeURIComponent(x.outcome)}`} className="block truncate font-medium hover:underline" title={x.title ?? ""}>
              {x.title ?? "Unknown market"}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-dim">
              {x.isNew && <span className="rounded bg-accent/15 px-1.5 font-medium text-accent">New</span>}
              {x.who && <Link href={`/whales/${x.who.wallet}`} className="max-w-40 truncate font-medium text-whale hover:underline">{traderName(x.who.name, x.who.wallet)}</Link>}
              <Action side={x.side} />
              <Side outcome={x.outcome} />
              <span>at <span className="font-mono tabular-nums">{cents(x.price)}</span>{(x.fills ?? 1) > 1 && ` in ${x.fills} trades`}</span>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono font-semibold tabular-nums">{usd(x.usd)}</div>
            <div className="mt-1 text-xs text-dim"><span className="font-mono tabular-nums">{ago(x.minutesAgo)}</span> ago</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

// Footer row on tables cut short for Free users
export function More({ hidden, what }: { hidden: number; what: string }) {
  if (hidden <= 0) return null;
  return (
    <Link href="/pricing" className="block border-t border-line px-3 py-2.5 text-center text-sm font-medium text-yes hover:bg-raised/60">
      {hidden} more {what} with Pro
    </Link>
  );
}

// Trader picture, or a muted two-tone circle derived from the wallet so each trader looks distinct
export function Avatar({ wallet, image, size = 32, priority = false }: { wallet: string; image?: string | null; size?: number; priority?: boolean }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- Polymarket-hosted avatars; small and already sized
    return <img src={image} alt="" width={size} height={size} loading={priority ? undefined : "lazy"} fetchPriority={priority ? "high" : undefined} className="shrink-0 rounded-full bg-raised object-cover" style={{ width: size, height: size }} />;
  }
  const h1 = parseInt(wallet.slice(2, 6), 16) % 360;
  const h2 = (h1 + 40 + (parseInt(wallet.slice(6, 8), 16) % 80)) % 360;
  return (
    <span
      aria-hidden
      className="shrink-0 rounded-full"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h1} 72% 60%), hsl(${h2} 68% 40%))` }}
    />
  );
}

// Underlined tabs for a filter that lives in the URL
export function Tabs({ label, options, current, href }: {
  label: string; options: [string, string][]; current: string; href: (value: string) => string;
}) {
  return (
    <nav aria-label={label} className="flex min-w-0 gap-1 overflow-x-auto border-b border-line">
      {options.map(([value, text]) => (
        <Link
          key={value}
          href={href(value)}
          aria-current={value === current ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-[15px] font-medium transition-colors duration-150 ${
            value === current ? "border-accent text-fg" : "border-transparent text-dim hover:text-fg"
          }`}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}

// Market picture from Polymarket, or a neutral square when there is none
export function MarketImage({ src, size = 28 }: { src?: string | null; size?: number }) {
  if (!src) return <span aria-hidden className="shrink-0 rounded-md bg-raised" style={{ width: size, height: size }} />;
  // eslint-disable-next-line @next/next/no-img-element -- Polymarket-hosted thumbnails; small and already sized
  return <img src={src} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-md bg-raised object-cover" style={{ width: size, height: size }} />;
}
