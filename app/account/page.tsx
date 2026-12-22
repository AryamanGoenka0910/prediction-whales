import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer, publicApiUrl } from "@/lib/plan";
import { api } from "@/lib/signals";
import { operationOutcome, type Outcome } from "@/lib/checkout";
import { apiBillingEnabled, billingEnabled, yearlyEnabled } from "@/lib/stripe";
import { deleteAccount, openBillingPortal, signOut } from "../account-actions";
import { PageHeader, Skeleton, container } from "../ui";
import { ApiKeys, type KeyRow } from "./api-keys";
import { TelegramAlerts, type AlertSettings } from "./telegram-alerts";

export const metadata: Metadata = { title: "Account", description: "Your plan, API keys and Telegram alerts." };

const button = "inline-flex h-10 cursor-pointer items-center rounded-md px-4 text-sm font-semibold transition-colors duration-150";

type Params = { checkout?: string; delete?: string };

const OUTCOMES: Record<Outcome["state"], string> = {
  confirmed: "Payment confirmed. If your new plan isn't shown below yet, reload in a few seconds.",
  processing: "Your payment is still processing. Your plan changes once Stripe confirms it.",
  action: "Your bank declined the charge or needs you to approve it. Your current plan is unchanged until it's paid.",
  open: "You haven't finished checking out. Nothing has been charged.",
  failed: "This purchase isn't active: it expired, failed or was cancelled.",
};

async function Account({ searchParams }: { searchParams: Promise<Params> }) {
  const [viewer, { checkout, delete: deleteError }] = await Promise.all([getViewer(), searchParams]);
  if (!viewer.user) redirect("/login?next=/account");
  const keys = viewer.api
    ? await api<KeyRow[]>(`/api/keys?${new URLSearchParams({ userId: viewer.user.id })}`).catch(() => null)
    : null;
  const alerts = viewer.pro
    ? await api<AlertSettings>(`/api/alerts?${new URLSearchParams({ userId: viewer.user.id })}`).catch(() => null)
    : null;

  const outcome = checkout && billingEnabled
    ? await operationOutcome(checkout, viewer.user.id).catch((e) => (console.error("[stripe] checkout status", e), null))
    : null;

  return (
    <div className="space-y-4">
      {checkout && (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 p-4 text-sm">
          {outcome ? OUTCOMES[outcome.state] : "We couldn't check that payment. Your current plan is shown below."}
          {outcome?.url && <> <a href={outcome.url} className="underline">{outcome.state === "open" ? "Continue checkout" : "Complete the payment"}</a></>}
        </p>
      )}
      {viewer.stopped && (
        <p role="alert" className="rounded-lg border border-no/40 p-4 text-sm">
          {viewer.stopped === "failed"
            ? "Your last payment failed, so paid features are off. Update your card under Manage billing."
            : "Your plan is paused, so paid features are off. Resume it under Manage billing."}
        </p>
      )}
      <dl className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
        <div className="bg-panel px-4 py-3">
          <dt className="text-xs text-dim">Email</dt>
          <dd className="mt-0.5 font-medium">{viewer.user.email}</dd>
        </div>
        <div className="bg-panel px-4 py-3">
          <dt className="text-xs text-dim">Plan</dt>
          <dd className={`mt-0.5 font-semibold ${viewer.pro ? "text-yes" : ""}`}>{viewer.api ? "API" : viewer.pro ? "Pro" : "Free"}{viewer.interval === "year" ? ", yearly" : viewer.interval === "month" ? ", monthly" : ""}</dd>
        </div>
      </dl>
      {alerts?.enabled && <TelegramAlerts settings={alerts} />}
      {viewer.api && (keys
        ? <ApiKeys keys={keys} baseUrl={publicApiUrl()} />
        : <p role="alert" className="text-sm text-no">Your API keys can&rsquo;t be loaded right now. Try again in a minute.</p>)}
      <div className="flex flex-wrap gap-3">
        {(viewer.pro || viewer.stopped) && billingEnabled && (
          <form action={openBillingPortal}>
            <button type="submit" className={`${button} border border-line bg-panel hover:bg-raised`}>Manage billing</button>
          </form>
        )}
        {!viewer.stopped && (!viewer.pro || (!viewer.api && apiBillingEnabled) || (viewer.interval === "month" && yearlyEnabled)) && (
          <Link href="/pricing" className={`${button} ${viewer.pro ? "border border-line bg-panel hover:bg-raised" : "bg-brand text-white hover:bg-brand/85"}`}>
            {viewer.pro ? "Change plan" : "See plans"}
          </Link>
        )}
        <form action={signOut}>
          <button type="submit" className={`${button} text-dim hover:text-fg`}>Sign out</button>
        </form>
      </div>
      <details open={!!deleteError} className="rounded-lg border border-line bg-panel p-4">
        <summary className="cursor-pointer text-sm font-semibold">Delete account</summary>
        <form action={deleteAccount} className="mt-3 space-y-3 text-sm">
          <p className="text-dim">
            This permanently deletes your account, API keys, Telegram alerts, and the traders and markets you follow.
            {viewer.pro && " Your subscription is cancelled right away, with no refund for the rest of this billing period."}
          </p>
          <label className="block">
            <span className="text-dim">Type DELETE to confirm</span>
            <input name="confirm" required autoComplete="off" aria-invalid={!!deleteError}
              className="mt-1 block h-10 w-full rounded-md border border-line bg-raised px-3" />
          </label>
          {deleteError && <p role="alert" className="text-no">Type DELETE in capitals to confirm.</p>}
          <button type="submit" className={`${button} border border-no/50 text-no hover:bg-no/10`}>Delete my account</button>
        </form>
      </details>
    </div>
  );
}

export default function AccountPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className={`${container} max-w-2xl py-6`}>
      <PageHeader title="Account" sub="Your plan and billing." />
      <Suspense fallback={<Skeleton className="h-40" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
