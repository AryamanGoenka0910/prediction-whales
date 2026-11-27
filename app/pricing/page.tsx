import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FREE_DELAY_HOURS, FREE_ROWS, FREE_SIGNAL_LIMIT, getViewer } from "@/lib/plan";
import { apiBillingEnabled, billingEnabled } from "@/lib/stripe";
import { startApiCheckout, startCheckout } from "../account-actions";
import { Waitlist } from "../waitlist";
import { Check, Minus } from "lucide-react";
import { PageHeader, container } from "../ui";

export const metadata: Metadata = { title: "Pricing", description: "Free, Pro and API plans for Prediction Whales: Polymarket whale signals, delayed on Free and live on Pro and API." };


const btn = "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-md px-6 text-sm font-semibold transition-colors duration-150";
const primary = `${btn} bg-brand text-white hover:bg-brand/85`;
const secondary = `${btn} border border-line bg-panel hover:bg-raised`;

const TIERS = [
  { name: "Free", price: "$0", period: "forever", who: "For following what the whales did.", features: [`Top ${FREE_SIGNAL_LIMIT} signals, ${FREE_DELAY_HOURS} hours late`, `Whale moves feed, ${FREE_DELAY_HOURS} hours late`, `Top ${FREE_ROWS} positions, holders and moves per page`, "Charts, analytics and track record"] },
  { name: "Pro", price: "Monthly", period: "cancel any time", who: "For acting on whale moves while they are fresh.", popular: true, features: ["Every signal, live", "Live badges: new, adding, exiting", "Every trader position and trade", "Every market holder and move", "CSV export of signals and moves"] },
  { name: "API", price: "$29", period: "per month", who: "For bots and models that need the data as JSON.", features: ["Everything in Pro", "Live signals and track record as JSON", "60 requests a minute per key", "Up to 3 API keys"] },
] as const;

// feature, Free, Pro, API
const ROWS: [string, string | boolean, string | boolean, string | boolean][] = [
  ["Signals", `Top ${FREE_SIGNAL_LIMIT}, delayed`, "All, live", "All, live"],
  ["Signal badges", "Delayed", "Live", "Live"],
  ["Whale moves feed", `${FREE_DELAY_HOURS}h late`, "Live", "Live"],
  ["Trader profile positions and trades", `Top ${FREE_ROWS}`, "All", "All"],
  ["Market page holders and moves", `Top ${FREE_ROWS}`, "All", "All"],
  ["Analytics, leaderboard, track record", true, true, true],
  ["CSV export", false, true, true],
  ["JSON API access", false, false, true],
  ["Rate limit", "—", "—", "60/min per key"],
];

const FAQ: [string, React.ReactNode][] = [
  ["Can I cancel any time?", "Yes. Plans are monthly and you can cancel from your account page. You keep access until the end of the period you paid for."],
  ["What does delayed mean?", `On Free, a signal or whale move only appears ${FREE_DELAY_HOURS} hours after it happens, and you see the strongest ${FREE_SIGNAL_LIMIT} signals. Pro and API see everything the moment it is flagged.`],
  ["Do you offer refunds?", "Subscriptions are billed monthly and are not refunded for a period already started. Cancel before the next renewal to avoid another charge. If something went wrong, get in touch."],
  ["Where does the data come from?", "Polymarket public data: open positions, trades and market prices. We score the traders and flag the signals."],
  ["Is this financial advice?", <>No. Signals are information, not recommendations, and past results do not predict future ones. See the <Link href="/disclaimer" className="text-accent underline">disclaimer</Link>.</>],
  ["What are the API limits?", "60 requests a minute per key, up to 3 keys per account. Over the limit you get a 429 with a Retry-After header."],
];

function Cell({ v }: { v: string | boolean }) {
  if (v === true) return <Check aria-label="Included" className="size-4 text-yes" />;
  if (v === false) return <Minus aria-label="Not included" className="size-4 text-dim" />;
  return <>{v}</>;
}

function TierCta({ name }: { name: string }) {
  if (name === "Pro") return <Cta />;
  if (name === "API") return <ApiCta />;
  return <Link href="/signals" className={secondary}>Start free</Link>;
}

async function Cta() {
  const viewer = await getViewer();
  const button = primary;
  if (viewer.pro) return <Link href="/account" className={button}>You&rsquo;re on Pro · Manage</Link>;
  if (!billingEnabled) {
    return (
      <div>
        <p className="text-sm text-dim">Pro isn&rsquo;t on sale yet. Leave your email and we&rsquo;ll tell you when it is.</p>
        <Waitlist />
      </div>
    );
  }
  if (!viewer.user) return <Link href="/login?next=/pricing" className={button}>Sign in to get Pro</Link>;
  return (
    <form action={startCheckout}>
      <button type="submit" className={button}>Get Pro</button>
    </form>
  );
}

async function ApiCta() {
  if (!apiBillingEnabled) return <p className="text-center text-sm text-dim">API plan coming soon.</p>;
  const viewer = await getViewer();
  const button = secondary;
  if (viewer.api) return <Link href="/account" className={button}>Your API keys</Link>;
  if (!viewer.user) return <Link href="/login?next=/pricing" className={button}>Sign in to get the API</Link>;
  return (
    <form action={startApiCheckout}>
      <button type="submit" className={button}>{viewer.pro ? "Upgrade to API" : "Get the API"}</button>
    </form>
  );
}

export default function PricingPage() {
  return (
    <div className={`${container} max-w-5xl py-6`}>
      <PageHeader title="Pricing" sub="Free shows you what the whales did. Pro shows you what they are doing now." />
      <div className="grid gap-4 md:grid-cols-3">
        {TIERS.map((t) => (
          <section key={t.name} className={`flex flex-col rounded-lg border bg-panel p-5 ${"popular" in t ? "border-brand ring-1 ring-brand" : "border-line"}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{t.name}</h2>
              {"popular" in t && <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">Most popular</span>}
            </div>
            <p className="mt-3"><span className="text-3xl font-semibold tracking-tight">{t.price}</span> <span className="text-sm text-dim">{t.period}</span></p>
            <p className="mt-1 text-sm text-dim">{t.who}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {t.features.map((f) => (
                <li key={f} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-yes" />{f}</li>
              ))}
            </ul>
            <div className="mt-5">
              <Suspense fallback={<div className="h-11" />}>
                <TierCta name={t.name} />
              </Suspense>
            </div>
          </section>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-dim">Monthly, cancel any time from your account page. Not financial advice.</p>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Compare plans</h2>
      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 text-left font-medium text-dim">Feature</th>
              <th scope="col" className="px-4 py-3 text-left font-semibold">Free</th>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-yes">Pro</th>
              <th scope="col" className="px-4 py-3 text-left font-semibold text-yes">API</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([feature, ...cells]) => (
              <tr key={feature} className="border-b border-line/60 last:border-0">
                <th scope="row" className="px-4 py-2.5 text-left font-normal">{feature}</th>
                {cells.map((v, i) => <td key={i} className="px-4 py-2.5 text-dim"><Cell v={v} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Questions</h2>
      <div className="divide-y divide-line rounded-lg border border-line bg-panel">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">{q}</summary>
            <p className="mt-2 text-sm text-dim">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
