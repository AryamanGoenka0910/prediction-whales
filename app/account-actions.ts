"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authEnabled, followLimit, getViewer, safePath, siteUrl, supabaseAdmin, supabaseServer } from "@/lib/plan";
import { api, ApiError } from "@/lib/signals";
import { visitorCountry } from "@/lib/countries";
import { billingPortalUrl, startPlan, stopBilling } from "@/lib/checkout";
import { billingEnabled, priceFor } from "@/lib/stripe";

export type FormState = { ok: boolean; message: string } | null;

export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return { ok: false, message: "Sign-in isn't set up on this server yet." };
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  const next = safePath(formData.get("next"));
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { ok: false, message: "Could not send the link just now. Try again in a minute." };
  return { ok: true, message: `Check ${email} for a sign-in link. It works once and expires in an hour.` };
}

export async function signOut() {
  if (authEnabled) await (await supabaseServer()).auth.signOut();
  revalidatePath("/", "layout"); // drop pages the browser cached while signed in
  redirect("/");
}

// Cancels any subscription immediately (no refund for the rest of the period), then deletes the user's
// data on the API server and the Supabase user. Deleting the user ends their sessions on every device,
// and the subscriptions row goes with it (on delete cascade). Stripe keeps its own payment records.
export async function deleteAccount(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/account");
  if (formData.get("confirm") !== "DELETE") redirect("/account?delete=confirm");
  const { id } = viewer.user;

  // Billing stops first: if any step fails, nothing is deleted and they can retry
  if (billingEnabled) await stopBilling(id);
  await api(`/api/users?${new URLSearchParams({ userId: id })}`, undefined, "DELETE");
  const { error } = await supabaseAdmin().auth.admin.deleteUser(id);
  if (error) throw error;

  await (await supabaseServer()).auth.signOut({ scope: "local" }); // the user is gone; just clear this browser's cookies
  revalidatePath("/", "layout");
  redirect("/");
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Starts a Pro checkout, or moves a monthly subscription to yearly (charged the difference now)
export async function choosePlan(formData: FormData) {
  const interval = formData.get("interval") === "year" ? "year" : "month";
  const requestKey = String(formData.get("requestKey") ?? "");
  if (!billingEnabled || !priceFor(interval) || !UUID.test(requestKey)) redirect("/pricing");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/pricing");
  redirect(await startPlan(viewer.user, interval, requestKey, await visitorCountry()));
}

// ─── Telegram alerts (Pro): the API server runs the bot and stores the settings ─

async function proUser(next: string) {
  const viewer = await getViewer();
  if (!viewer.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!viewer.pro) redirect("/pricing");
  return viewer.user;
}

export async function connectTelegram() {
  const user = await proUser("/account");
  const { url } = await api<{ url: string }>("/api/alerts/link", { userId: user.id });
  redirect(url); // opens the bot; pressing Start links this account
}

export async function saveAlertSettings(formData: FormData) {
  const user = await proUser("/account");
  await api("/api/alerts/settings", {
    userId: user.id,
    newSignals: formData.get("newSignals") === "on",
    exits: formData.get("exits") === "on",
  });
  revalidatePath("/account");
}

export async function disconnectTelegram() {
  const user = await proUser("/account");
  await api(`/api/alerts?${new URLSearchParams({ userId: user.id })}`, undefined, "DELETE");
  revalidatePath("/account");
}

// ─── Follows (any plan): what the dashboard shows. Pro's Telegram alerts use the trader follows too ─

async function signedIn(next: string) {
  const viewer = await getViewer();
  if (!viewer.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { userId: viewer.user.id, max: followLimit(viewer.pro) };
}

const WALLET = /^0x[0-9a-fA-F]{40}$/;
const CONDITION = /^0x[0-9a-fA-F]{64}$/;

export async function followWhale(formData: FormData) {
  // the dashboard's form also takes a pasted Polymarket profile link
  const wallet = String(formData.get("wallet") ?? "").match(/0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/)?.[0];
  if (!wallet) redirect("/dashboard?error=wallet");
  const { userId, max } = await signedIn(`/whales/${wallet}`);
  try {
    await api("/api/alerts/follows", { userId, wallet, max });
  } catch (e) {
    redirect(`/dashboard?error=${e instanceof ApiError && e.status === 409 ? "traders-full" : "unavailable"}`);
  }
  revalidatePath(`/whales/${wallet}`);
  revalidatePath("/dashboard");
  if (formData.get("from") === "dashboard") redirect("/dashboard"); // clears an earlier ?error
}

export async function unfollowWhale(formData: FormData) {
  const { userId } = await signedIn("/dashboard");
  const wallet = String(formData.get("wallet") ?? "");
  if (!WALLET.test(wallet)) redirect("/dashboard");
  await api(`/api/alerts/follows?${new URLSearchParams({ userId, wallet })}`, undefined, "DELETE");
  revalidatePath(`/whales/${wallet}`);
  revalidatePath("/dashboard");
  revalidatePath("/account");
}

export async function trackMarket(formData: FormData) {
  const conditionId = String(formData.get("conditionId") ?? ""), outcome = String(formData.get("outcome") ?? "");
  if (!CONDITION.test(conditionId)) redirect("/dashboard");
  const { userId, max } = await signedIn(`/markets/${conditionId}?outcome=${encodeURIComponent(outcome)}`);
  try {
    await api("/api/follows/markets", { userId, conditionId, outcome, max });
  } catch (e) {
    redirect(`/dashboard?error=${e instanceof ApiError && e.status === 409 ? "markets-full" : "unavailable"}`);
  }
  revalidatePath(`/markets/${conditionId}`);
  revalidatePath("/dashboard");
}

// Pro: one Telegram message when a tracked side reaches a price. An empty price removes the alert.
export async function savePriceAlert(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/dashboard");
  const conditionId = String(formData.get("conditionId") ?? ""), outcome = String(formData.get("outcome") ?? "");
  if (!CONDITION.test(conditionId)) redirect("/dashboard");
  const typed = String(formData.get("cents") ?? "").trim(), cents = Number(typed);
  if (typed && !viewer.pro) redirect("/pricing");
  if (typed && !(cents >= 1 && cents <= 99)) redirect("/dashboard?error=price");
  try {
    await api("/api/follows/markets/alert", { userId: viewer.user.id, conditionId, outcome, target: typed ? cents / 100 : null });
  } catch (e) {
    redirect(`/dashboard?error=${e instanceof ApiError && e.status === 409 ? "price-now" : "unavailable"}`);
  }
  revalidatePath("/dashboard");
  redirect("/dashboard"); // clears an earlier ?error
}

export async function untrackMarket(formData: FormData) {
  const { userId } = await signedIn("/dashboard");
  const conditionId = String(formData.get("conditionId") ?? ""), outcome = String(formData.get("outcome") ?? "");
  if (!CONDITION.test(conditionId)) redirect("/dashboard");
  await api(`/api/follows/markets?${new URLSearchParams({ userId, conditionId, outcome })}`, undefined, "DELETE");
  revalidatePath(`/markets/${conditionId}`);
  revalidatePath("/dashboard");
}

export async function openBillingPortal() {
  if (!billingEnabled) redirect("/account");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/account");
  redirect(await billingPortalUrl(viewer.user.id));
}
