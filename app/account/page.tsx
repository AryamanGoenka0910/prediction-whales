import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/lib/plan";
import { api } from "@/lib/signals";
import { operationOutcome, type Outcome } from "@/lib/checkout";
import { billingEnabled, yearlyEnabled } from "@/lib/stripe";
import { deleteAccount, openBillingPortal } from "../account-actions";
import { signOut } from "../auth-actions";
import { Skeleton, container } from "../ui";
import { Section } from "./section";
import { TelegramAlerts, type AlertSettings } from "./telegram-alerts";

export const metadata: Metadata = { title: "Account", description: "Your plan and Telegram alerts." };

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
      <div className="border-b border-line">
        <Section id="plan" title="Plan">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xl font-semibold">
              {viewer.pro ? "Pro" : "Free"}
              {viewer.interval && <span className="ml-2 text-sm font-normal text-dim">{viewer.interval === "year" ? "billed yearly" : "billed monthly"}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {!viewer.stopped && (!viewer.pro || (viewer.interval === "month" && yearlyEnabled)) && (
                <Link href="/pricing" className={`${button} ${viewer.pro ? "border border-line hover:bg-raised" : "bg-brand text-white hover:bg-brand/85"}`}>
                  {viewer.pro ? "Change plan" : "See plans"}
                </Link>
              )}
              {(viewer.pro || viewer.stopped) && billingEnabled && (
                <form action={openBillingPortal}>
                  <button type="submit" className={`${button} border border-line hover:bg-raised`}>Manage billing</button>
                </form>
              )}
            </div>
          </div>
        </Section>
        {alerts?.enabled && <TelegramAlerts settings={alerts} />}
        <Section id="sign-in" title="Sign-in">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="min-w-0 break-words">{viewer.user.email ?? "Signed in with Telegram"}</p>
            <div className="flex flex-wrap gap-2">
              {viewer.user.email && <Link href="/forgot-password" className={`${button} border border-line hover:bg-raised`}>Change password</Link>}
              <form action={signOut}>
                <button type="submit" className={`${button} border border-line hover:bg-raised`}>Sign out</button>
              </form>
            </div>
          </div>
        </Section>
        <Section id="delete" title="Delete account">
          <p className="max-w-prose text-sm text-dim">
            This permanently deletes your account, Telegram alerts, and the traders and markets you follow.
            {viewer.pro && " Your subscription is cancelled right away, with no refund for the rest of this billing period."}
          </p>
          <details open={!!deleteError} className="mt-3 text-sm">
            <summary className="inline-flex h-10 cursor-pointer items-center font-semibold text-no underline-offset-4 hover:underline">Delete my account…</summary>
            <form action={deleteAccount} className="mt-2 flex max-w-md flex-wrap items-end gap-3">
              <label className="min-w-0 flex-1">
                <span className="text-dim">Type DELETE to confirm</span>
                <input name="confirm" required autoComplete="off" aria-invalid={!!deleteError}
                  className="mt-1 block h-10 w-full rounded-md border border-dim/55 bg-panel px-3 focus:border-accent" />
              </label>
              <button type="submit" className={`${button} border border-no/50 text-no hover:bg-no/10`}>Delete my account</button>
              {deleteError && <p role="alert" className="basis-full text-no">Type DELETE in capitals to confirm.</p>}
            </form>
          </details>
        </Section>
      </div>
    </div>
  );
}

export default function AccountPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className={`${container} py-6`}>
      <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Account</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Account searchParams={searchParams} />
      </Suspense>
      </div>
    </div>
  );
}
