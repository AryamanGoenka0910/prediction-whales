import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FREE_DELAY_HOURS, FREE_ROWS, FREE_SIGNAL_LIMIT, getViewer } from "@/lib/plan";
import { billingEnabled } from "@/lib/stripe";
import { startCheckout } from "../account-actions";
import { Waitlist } from "../waitlist";
import { PageHeader, container } from "../ui";

export const metadata: Metadata = { title: "Pricing" };

const ROWS: [string, string, string][] = [
  ["Signals", `Top ${FREE_SIGNAL_LIMIT}, ${FREE_DELAY_HOURS} hours late`, "Every signal, live"],
  ["Signal badges (new, whales adding, whales exiting, below whale entry)", "On delayed signals", "Live"],
  ["Whale moves feed", `${FREE_DELAY_HOURS} hours late`, "Live"],
  ["Trader profiles", `Charts, top ${FREE_ROWS} positions and trades`, "Every position and trade"],
  ["Market pages", `Charts, top ${FREE_ROWS} holders and moves`, "Every holder and move"],
  ["CSV export", "—", "Signals and moves"],
  ["Analytics, leaderboard, track record", "Included", "Included"],
];

const check = <svg aria-hidden viewBox="0 0 16 16" className="mr-1.5 inline size-4 text-yes"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

async function Cta() {
  const viewer = await getViewer();
  const button = "inline-flex h-11 cursor-pointer items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85";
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

export default function PricingPage() {
  return (
    <div className={`${container} max-w-4xl py-6`}>
      <PageHeader title="Pricing" sub="Free shows you what the whales did. Pro shows you what they are doing now." />
      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 text-left font-medium text-dim">Feature</th>
              <th scope="col" className="w-48 px-4 py-3 text-left font-semibold">Free</th>
              <th scope="col" className="w-48 px-4 py-3 text-left font-semibold text-yes">Pro</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([feature, free, pro]) => (
              <tr key={feature} className="border-b border-line/60 last:border-0">
                <th scope="row" className="px-4 py-2.5 text-left font-normal">{feature}</th>
                <td className="px-4 py-2.5 text-dim">{free}</td>
                <td className="px-4 py-2.5">{check}{pro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 text-center">
        <Suspense fallback={<div className="h-11" />}>
          <Cta />
        </Suspense>
        <p className="mt-3 text-xs text-dim">Monthly, cancel any time from your account page. Not financial advice.</p>
      </div>
    </div>
  );
}
