import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/plan";
import { billingEnabled } from "@/lib/stripe";
import { openBillingPortal, signOut, startCheckout } from "../account-actions";
import { PageHeader, Skeleton, container } from "../ui";

export const metadata: Metadata = { title: "Account" };

const button = "inline-flex h-10 cursor-pointer items-center rounded-md px-4 text-sm font-semibold transition-colors duration-150";

async function Account({ searchParams }: { searchParams: Promise<{ upgraded?: string }> }) {
  const [viewer, { upgraded }] = await Promise.all([getViewer(), searchParams]);
  if (!viewer.user) redirect("/login?next=/account");

  return (
    <div className="space-y-4">
      {upgraded && !viewer.pro && (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 p-4 text-sm">
          Thanks. Pro switches on as soon as Stripe confirms the payment, usually within a few seconds. Reload this page if it
          still says Free.
        </p>
      )}
      <dl className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
        <div className="bg-panel px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-dim">Email</dt>
          <dd className="mt-0.5 font-medium">{viewer.user.email}</dd>
        </div>
        <div className="bg-panel px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-dim">Plan</dt>
          <dd className={`mt-0.5 font-semibold ${viewer.pro ? "text-yes" : ""}`}>{viewer.pro ? "Pro" : "Free"}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3">
        {viewer.pro && billingEnabled && (
          <form action={openBillingPortal}>
            <button type="submit" className={`${button} border border-line bg-panel hover:bg-raised`}>Manage billing</button>
          </form>
        )}
        {!viewer.pro && billingEnabled && (
          <form action={startCheckout}>
            <button type="submit" className={`${button} bg-yes text-bg hover:bg-yes/85`}>Upgrade to Pro</button>
          </form>
        )}
        {!viewer.pro && !billingEnabled && (
          <Link href="/pricing" className={`${button} border border-line bg-panel hover:bg-raised`}>See what Pro includes</Link>
        )}
        <form action={signOut}>
          <button type="submit" className={`${button} text-dim hover:text-fg`}>Sign out</button>
        </form>
      </div>
    </div>
  );
}

export default function AccountPage({ searchParams }: { searchParams: Promise<{ upgraded?: string }> }) {
  return (
    <div className={`${container} max-w-2xl py-6`}>
      <PageHeader title="Account" sub="Your plan and billing." />
      <Suspense fallback={<Skeleton className="h-40" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
