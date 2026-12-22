import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { Suspense } from "react";
import { FREE_DELAY_HOURS, FREE_FOLLOWS, FREE_ROWS, FREE_SIGNAL_LIMIT, PRO_FOLLOWS, getViewer } from "@/lib/plan";
import { canSellTo, visitorCountry } from "@/lib/countries";
import { apiBillingEnabled, billingEnabled, yearlyEnabled, type Plan } from "@/lib/stripe";
import { choosePlan } from "../account-actions";
import { Waitlist } from "../waitlist";
import { Check, Minus, Plus } from "lucide-react";
import { container } from "../ui";

export const metadata: Metadata = { title: "Pricing", description: "Free, Pro and API plans for Prediction Whales: Polymarket whale signals, delayed on Free and live on Pro and API." };


const btn = "inline-flex h-12 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-6 text-sm font-semibold transition-colors duration-150";
const primary = `${btn} bg-brand text-white hover:bg-brand/85 active:bg-brand/75`;
const secondary = `${btn} border border-dim/55 hover:bg-raised active:bg-panel`;

// Shown only while that billing period is picked (the radios in the Plans section)
const monthlyOnly = "group-has-[#billing-year:checked]/plans:hidden";
const yearlyOnly = "group-not-has-[#billing-year:checked]/plans:hidden";

// Prices must match the Stripe prices in .env; yearly is 30% off twelve months
const TIERS = [
  { name: "Free", price: "$0", period: "forever", yearly: null, who: "For following what the whales did.", features: [`Your own dashboard: ${FREE_FOLLOWS} traders, ${FREE_FOLLOWS} markets`, `Top ${FREE_SIGNAL_LIMIT} signals, ${FREE_DELAY_HOURS} hours late`, `Whale moves feed, ${FREE_DELAY_HOURS} hours late`, "Charts, analytics and track record", `Top ${FREE_ROWS} rows per page`] },
  { name: "Pro", price: "$15", period: "per month", yearly: { perMonth: "$10.50", total: "$126" }, who: "For acting on whale moves while they are fresh.", features: [`Follow ${PRO_FOLLOWS} traders and ${PRO_FOLLOWS} markets, live`, "Every signal, live", "Live badges: new, adding, exiting", "Every trader position and trade", "CSV export"] },
  { name: "API", price: "$29", period: "per month", yearly: { perMonth: "$20.30", total: "$243.60" }, who: "For bots and models that need the data as JSON.", features: ["Everything in Pro", "Signals and track record as JSON", "60 requests a minute per key", "Up to 3 keys"] },
] as const;

// feature, Free, Pro, API
const ROWS: [string, string | boolean, string | boolean, string | boolean][] = [
  ["Signals", `Top ${FREE_SIGNAL_LIMIT}, delayed`, "All, live", "All, live"],
  ["Dashboard: traders and markets you follow", `${FREE_FOLLOWS} each, ${FREE_DELAY_HOURS}h late`, `${PRO_FOLLOWS} each, live`, `${PRO_FOLLOWS} each, live`],
  ["Telegram alerts: signals, followed traders, price targets", false, true, true],
  ["Signal badges", "Delayed", "Live", "Live"],
  ["Whale moves feed", `${FREE_DELAY_HOURS}h late`, "Live", "Live"],
  ["Trader profile positions and trades", `Top ${FREE_ROWS}`, "All", "All"],
  ["Market page holders and moves", `Top ${FREE_ROWS}`, "All", "All"],
  ["Analytics, leaderboard, track record", true, true, true],
  ["CSV export", false, true, true],
  ["JSON API access", false, false, true],
  ["Rate limit", false, false, "60/min per key"],
];

const FAQ: [string, React.ReactNode][] = [
  ["Can I cancel any time?", "Yes, from your account page, on monthly or yearly. You keep access until the end of the month or year you paid for."],
  ["What does delayed mean?", `On Free, a signal or whale move only appears ${FREE_DELAY_HOURS} hours after it happens, and you see the strongest ${FREE_SIGNAL_LIMIT} signals. Pro and API see everything the moment it is flagged.`],
  ["Is tax included?", "No. Sales tax, VAT or GST is added at checkout where it applies, based on your billing address. Payments are sold through Link, a Stripe company, which collects the tax and sends your receipt."],
  ["Which countries can subscribe?", "The US, Canada, the UK, the EU and most other countries where Stripe handles sales tax for us, about 80 in all. If yours isn't covered, this page says so in place of the buy button. Free works everywhere."],
  ["Do you offer refunds?", "Subscriptions are billed monthly or yearly and are not refunded for a period already started. Cancel before the next renewal to avoid another charge. If something went wrong, get in touch."],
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
  if (!billingEnabled && !viewer.pro) {
    return (
      <div>
        <p className="text-sm text-dim">Pro isn&rsquo;t on sale yet. Leave your email and we&rsquo;ll tell you when it is.</p>
        <Waitlist />
      </div>
    );
  }
  if (viewer.pro) return <Subscribed plan="pro" manage="Manage Pro" className={primary} canSwitch={!viewer.api && viewer.interval === "month"} />;
  if (!canSellTo(await visitorCountry())) return <NotSoldHere />;
  if (!viewer.user) return <Link href="/login?next=/pricing" className={primary}>Sign in to get Pro</Link>;
  return <PlanForm plan="pro" label="Get Pro" className={primary} />;
}

async function ApiCta() {
  if (!apiBillingEnabled) return <p className="flex h-12 items-center text-sm text-dim">API plan coming soon.</p>;
  const viewer = await getViewer();
  if (viewer.api) return <Subscribed plan="api" manage="Your API keys" className={secondary} canSwitch={viewer.interval === "month"} />;
  if (!viewer.pro && !canSellTo(await visitorCountry())) return <NotSoldHere />;
  if (!viewer.user) return <Link href="/login?next=/pricing" className={secondary}>Sign in to get the API</Link>;
  return (
    <>
      <PlanForm plan="api" label={viewer.pro ? "Upgrade to API" : "Get the API"} className={secondary} />
      {viewer.pro && <ChargedNow />}
    </>
  );
}

const NotSoldHere = () => <p className="flex min-h-12 items-center text-sm text-dim">Paid plans aren&rsquo;t available in your country yet. Free works everywhere.</p>;

const ChargedNow = () => <p className="mt-3 text-sm text-dim">Charged now to your saved card, less the unused part of your current plan.</p>;

// Already on this plan: a link to the account, or on yearly, the switch from monthly
function Subscribed({ plan, manage, className, canSwitch }: { plan: Plan; manage: string; className: string; canSwitch: boolean }) {
  if (!canSwitch || !yearlyEnabled) return <Link href="/account" className={className}>{manage}</Link>;
  return (
    <>
      <Link href="/account" className={`${className} ${monthlyOnly}`}>{manage}</Link>
      <div className={yearlyOnly}>
        <PlanForm plan={plan} label="Switch to yearly" className={className} />
        <ChargedNow />
      </div>
    </>
  );
}

// One submit button per billing period, only the picked one visible. The request key makes a double click
// or a resubmitted form return the first checkout instead of starting another.
function PlanForm({ plan, label, className }: { plan: Plan; label: string; className: string }) {
  return (
    <form action={choosePlan}>
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="requestKey" value={randomUUID()} />
      <button type="submit" name="interval" value="month" className={`${className} ${monthlyOnly}`}>{label}</button>
      {yearlyEnabled && <button type="submit" name="interval" value="year" className={`${className} ${yearlyOnly}`}>{label}</button>}
    </form>
  );
}

export default function PricingPage() {
  return (
    <>
      {/* Banner: a short head, the tiers start inside the first screen */}
      <section className="flex items-center py-16 lg:min-h-[50svh] lg:py-0">
        <div className={container}>
          <h1 className="text-display-s font-semibold">Pricing</h1>
          <p className="mt-5 max-w-[44ch] text-lead text-dim">Free shows you what the whales did. Pro shows you what they are doing now.</p>
        </div>
      </section>

      {/* Offer: three tiers, Pro carried by its filled button */}
      <section aria-label="Plans" className="group/plans pb-24 lg:pb-36">
        <div className={container}>
          {yearlyEnabled && (
            <fieldset className="mb-8 inline-flex rounded-md border border-line bg-panel p-1 text-sm font-semibold">
              <legend className="sr-only">Billing period</legend>
              {([["year", "Yearly, save 30%"], ["month", "Monthly"]] as const).map(([value, label]) => (
                <label key={value} className="cursor-pointer rounded px-4 py-2 text-dim has-checked:bg-raised has-checked:text-fg has-focus-visible:outline-2 has-focus-visible:outline-brand">
                  <input type="radio" name="billing" id={`billing-${value}`} defaultChecked={value === "year"} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <div className="grid gap-6 md:grid-cols-3">
            {TIERS.map((t) => (
              <section key={t.name} aria-labelledby={`tier-${t.name}`} className={`flex flex-col rounded-lg border bg-panel p-8 ${t.name === "Pro" ? "border-brand" : "border-line"}`}>
                <p id={`tier-${t.name}`} className="flex items-baseline justify-between gap-4 text-title font-semibold">
                  {t.name}
                  {t.name === "Pro" && <span className="text-sm font-medium text-accent">Live data</span>}
                </p>
                <p className="mt-6 flex items-baseline gap-2">
                  <span className={`font-mono text-display-s font-semibold tabular-nums ${t.yearly ? monthlyOnly : ""}`}>{t.price}</span>
                  {t.yearly && <span className={`font-mono text-display-s font-semibold tabular-nums ${yearlyOnly}`}>{t.yearly.perMonth}</span>}
                  <span className="text-sm text-dim">
                    {t.period}
                    {t.yearly && <span className={`block ${yearlyOnly}`}>billed {t.yearly.total} a year</span>}
                  </span>
                </p>
                <p className="mt-3 text-dim">{t.who}</p>
                <ul className="mt-8 flex-1 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex gap-3"><Check aria-hidden className="mt-1 size-4 shrink-0 text-yes" />{f}</li>
                  ))}
                </ul>
                <div className="mt-10">
                  <Suspense fallback={<div className="h-12" />}>
                    <TierCta name={t.name} />
                  </Suspense>
                </div>
              </section>
            ))}
          </div>
          <p className="mt-6 text-sm text-dim">Prices in USD, plus tax where it applies. Cancel any time from your account page. Not financial advice.</p>
        </div>
      </section>

      {/* Table: the full comparison, rules only, the feature column pinned on a phone */}
      <section aria-labelledby="compare" className="border-t border-line py-24 lg:py-30">
        <div className={container}>
          <h2 id="compare" className="text-section font-semibold">Compare plans</h2>
          <div className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-line text-sm">
                  <th scope="col" className="sticky left-0 bg-bg py-4 pr-4 text-left font-medium text-dim">Feature</th>
                  <th scope="col" className="px-4 py-4 text-left font-semibold">Free</th>
                  <th scope="col" className="px-4 py-4 text-left font-semibold">Pro</th>
                  <th scope="col" className="px-4 py-4 text-left font-semibold">API</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([feature, ...cells]) => (
                  <tr key={feature} className="border-b border-line">
                    <th scope="row" className="sticky left-0 bg-bg py-4 pr-4 text-left font-medium">{feature}</th>
                    {cells.map((v, i) => <td key={i} className="px-4 py-4 text-dim"><Cell v={v} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Rows: questions, the head beside them */}
      <section aria-labelledby="questions" className="border-t border-line py-24 lg:py-36">
        <div className={`${container} grid gap-12 lg:grid-cols-12`}>
          <h2 id="questions" className="text-section font-semibold lg:col-span-4">Questions</h2>
          <div className="border-t border-line lg:col-span-8">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-title font-semibold transition-colors duration-150 hover:text-accent active:text-dim [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus aria-hidden className="size-5 shrink-0 text-dim transition-transform duration-150 motion-reduce:transition-none group-open:rotate-45" />
                </summary>
                <p className="max-w-[60ch] pb-6 text-dim">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
