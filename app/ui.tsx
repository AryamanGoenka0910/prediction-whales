// Shared presentational pieces. No hooks, so usable from server and client components.
import Link from "next/link";

export const container = "mx-auto w-full max-w-[1400px] px-4 md:px-6";

// Lives here, not in nav.tsx: a "use client" file cannot export data to the server layout
export const LINKS = [
  { href: "/signals", label: "Signals" },
  { href: "/moves", label: "Moves" },
  { href: "/analytics", label: "Analytics" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/whales", label: "Whales" },
  { href: "/track-record", label: "Track record" },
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

export function PageHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm text-dim">{sub}</p>
    </div>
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
      className={`animate-pulse rounded-lg border border-line bg-panel ${className}`}
    />
  );
}

// Polymarket returns the wallet as the name for users without a handle
export const traderName = (username: string | null, wallet: string) =>
  username && !username.startsWith("0x") ? username : `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;

// Filter that lives in the URL: each option is a link, so views can be shared and work without scripts
export function Pills({ label, options, current, href }: {
  label: string; options: [string, string][]; current: string; href: (value: string) => string;
}) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 items-center gap-1 overflow-x-auto">
      <span className="mr-1 shrink-0 text-xs text-dim">{label}</span>
      {options.map(([value, text]) => (
        <Link
          key={value}
          href={href(value)}
          aria-current={value === current ? "true" : undefined}
          className={`flex h-10 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-sm font-medium transition-colors duration-150 md:h-8 ${
            value === current ? "bg-accent/15 text-accent" : "text-dim hover:bg-raised hover:text-fg"
          }`}
        >
          {text}
        </Link>
      ))}
    </div>
  );
}

export function Select({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: [string, string][];
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-dim">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 cursor-pointer rounded-md border border-line bg-bg px-2 text-sm text-fg md:h-8"
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>{text}</option>
        ))}
      </select>
    </label>
  );
}
