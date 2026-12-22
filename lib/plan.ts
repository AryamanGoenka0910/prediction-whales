// Who is viewing, and whether they get Pro. Server-only: reads the session cookie.
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const FREE_DELAY_HOURS = 4;  // free users see a signal or move this long after it happens
export const FREE_SIGNAL_LIMIT = 10;
export const FREE_FOLLOWS = 5;      // traders, and separately markets, a free user can follow
export const PRO_FOLLOWS = 20;      // the API's MAX_FOLLOWS caps this too
export const FREE_ROWS = 5;         // rows shown per table on trader and market pages

const SUPABASE_URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
export const authEnabled = !!(SUPABASE_URL && ANON);

// A same-site path to send someone to after sign-in, or the fallback. Resolving against a fixed origin
// catches every trick that leaves the site: "//x.com", "/\\x.com" (browsers read it as //x.com), "https:…".
export function safePath(next: unknown, fallback = "/signals"): string {
  if (typeof next !== "string" || next === "") return fallback;
  try {
    const url = new URL(next, "http://site.invalid");
    // "/.//x.com" stays on the origin but its path normalizes to "//x.com"
    return url.origin === "http://site.invalid" && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : fallback;
  } catch {
    return fallback;
  }
}

export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
// Where API customers send requests: the signals API's public address
export const publicApiUrl = () =>
  (process.env.PUBLIC_API_URL ?? process.env.SIGNALS_API_URL ?? "http://localhost:8080").replace(/\/$/, "");

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL!, ANON!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components can't write cookies; proxy.ts refreshes the session instead
        }
      },
    },
  });
}

// Bypasses row-level security: only for the Stripe webhook and checkout, never with user input as the key
export function supabaseAdmin() {
  return createClient(SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}

export interface Viewer {
  user: { id: string; email: string | null } | null;
  pro: boolean;
  api: boolean; // on the API plan: Pro plus API keys
  interval: string | null; // 'month' or 'year' while subscribed
  // No access, but still has a subscription to sort out in the billing portal: a declined renewal, or a pause
  stopped: "failed" | "paused" | null;
}

const ACTIVE = new Set(["active", "trialing"]);

// cache(): the header and the page share one lookup per request
export const getViewer = cache(async (): Promise<Viewer> => {
  // local development without Stripe: DEV_UNLOCK_PRO=1 shows everything; never honoured in production
  const devPro = process.env.NODE_ENV !== "production" && process.env.DEV_UNLOCK_PRO === "1";
  if (!authEnabled) return { user: null, pro: devPro, api: false, interval: null, stopped: null };
  await connection(); // Supabase reads the clock, which Next refuses while prefetching a signed-in page
  const supabase = await supabaseServer();
  // getClaims verifies the session token's signature locally; proxy.ts already made the network call that refreshes it
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return { user: null, pro: devPro, api: false, interval: null, stopped: null };
  const { data: sub } = await supabase.from("subscriptions").select("status, plan, billing_interval").eq("user_id", id).maybeSingle();
  const active = ACTIVE.has(sub?.status ?? "");
  // DEV_UNLOCK_PRO also unlocks API keys locally, so the key flow can be tried without Stripe
  return {
    user: { id, email: data.claims.email ?? null },
    pro: devPro || active,
    api: devPro || (active && sub?.plan === "api"),
    interval: active ? (sub?.billing_interval ?? null) : null,
    stopped: ["past_due", "unpaid"].includes(sub?.status ?? "") ? "failed" : sub?.status === "paused" ? "paused" : null,
  };
});

export const followLimit = (pro: boolean) => (pro ? PRO_FOLLOWS : FREE_FOLLOWS);

export const signalKey = (s: { conditionId: string; outcome: string }) => `${s.conditionId}::${s.outcome}`;

// Free: only signals older than the delay, strongest ten. Pro: everything, live.
export function gateSignals<T extends { flaggedHoursAgo?: number | null; convictionScore?: number }>(signals: T[], pro: boolean) {
  if (pro) return { visible: signals, hidden: 0 };
  const visible = signals
    .filter((s) => s.flaggedHoursAgo != null && s.flaggedHoursAgo >= FREE_DELAY_HOURS)
    .sort((a, b) => (b.convictionScore ?? 0) - (a.convictionScore ?? 0))
    .slice(0, FREE_SIGNAL_LIMIT);
  return { visible, hidden: signals.length - visible.length };
}

// Free viewers don't get open signals flagged within the delay window; resolved and older ones stay public
export const publicTrackRecord = <T extends { finalPrice: number | null; firstAt: string }>(signals: T[], pro: boolean, nowMs: number): T[] =>
  pro ? signals : signals.filter((s) => s.finalPrice != null || nowMs - Date.parse(s.firstAt) >= FREE_DELAY_HOURS * 3600_000);
