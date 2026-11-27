import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer, publicApiUrl } from "@/lib/plan";
import { api } from "@/lib/signals";
import { apiBillingEnabled, billingEnabled } from "@/lib/stripe";
import { openBillingPortal, signOut, startApiCheckout, startCheckout } from "../account-actions";
import { PageHeader, Skeleton, container } from "../ui";
import { ApiKeys, type KeyRow } from "./api-keys";
import { TelegramAlerts, type AlertSettings } from "./telegram-alerts";

export const metadata: Metadata = { title: "Account", description: "Your plan, API keys and Telegram alerts." };

const button = "inline-flex h-10 cursor-pointer items-center rounded-md px-4 text-sm font-semibold transition-colors duration-150";

type Params = { upgraded?: string; follows?: string };

async function Account({ searchParams }: { searchParams: Promise<Params> }) {
  const [viewer, { upgraded, follows }] = await Promise.all([getViewer(), searchParams]);
  if (!viewer.user) redirect("/login?next=/account");
  const keys = viewer.api
    ? await api<KeyRow[]>(`/api/keys?${new URLSearchParams({ userId: viewer.user.id })}`).catch(() => null)
    : null;
  const alerts = viewer.pro
    ? await api<AlertSettings>(`/api/alerts?${new URLSearchParams({ userId: viewer.user.id })}`).catch(() => null)
    : null;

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
          <dt className="text-xs text-dim">Email</dt>
          <dd className="mt-0.5 font-medium">{viewer.user.email}</dd>
        </div>
        <div className="bg-panel px-4 py-3">
          <dt className="text-xs text-dim">Plan</dt>
          <dd className={`mt-0.5 font-semibold ${viewer.pro ? "text-yes" : ""}`}>{viewer.api ? "API" : viewer.pro ? "Pro" : "Free"}</dd>
        </div>
      </dl>
      {alerts?.enabled && <TelegramAlerts settings={alerts} full={follows === "full"} />}
      {viewer.api && (keys
        ? <ApiKeys keys={keys} baseUrl={publicApiUrl()} />
        : <p role="alert" className="text-sm text-no">Your API keys can&rsquo;t be loaded right now. Try again in a minute.</p>)}
      <div className="flex flex-wrap gap-3">
        {!viewer.api && apiBillingEnabled && (
          <form action={startApiCheckout}>
            <button type="submit" className={`${button} border border-line bg-panel hover:bg-raised`}>
              {viewer.pro ? "Upgrade to API" : "Get the API plan"}
            </button>
          </form>
        )}
        {viewer.pro && billingEnabled && (
          <form action={openBillingPortal}>
            <button type="submit" className={`${button} border border-line bg-panel hover:bg-raised`}>Manage billing</button>
          </form>
        )}
        {!viewer.pro && billingEnabled && (
          <form action={startCheckout}>
            <button type="submit" className={`${button} bg-brand text-white hover:bg-brand/85`}>Upgrade to Pro</button>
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
