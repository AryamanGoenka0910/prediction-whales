"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authEnabled, getViewer, safePath, siteUrl, supabaseAdmin, supabaseServer } from "@/lib/plan";
import { api, ApiError } from "@/lib/signals";
import { apiBillingEnabled, billingEnabled, stripe } from "@/lib/stripe";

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
  const customer = billingEnabled ? await customerIdFor(id) : null;
  if (customer) {
    const { data: subs } = await stripe().subscriptions.list({ customer, status: "all", limit: 100 });
    for (const s of subs) {
      if (s.status !== "canceled" && s.status !== "incomplete_expired") await stripe().subscriptions.cancel(s.id);
    }
  }
  await api(`/api/users?${new URLSearchParams({ userId: id })}`, undefined, "DELETE");
  const { error } = await supabaseAdmin().auth.admin.deleteUser(id);
  if (error) throw error;

  await (await supabaseServer()).auth.signOut({ scope: "local" }); // the user is gone; just clear this browser's cookies
  revalidatePath("/", "layout");
  redirect("/");
}

async function customerIdFor(userId: string) {
  const { data } = await supabaseAdmin().from("subscriptions").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  return (data?.stripe_customer_id as string | null) ?? null;
}

// One Stripe customer per user, saved before checkout, so every checkout (two tabs, a double click,
// resubscribing) lands on the same customer and the webhook sees all of that user's subscriptions.
async function customerFor(user: { id: string; email: string | null }): Promise<string> {
  const existing = await customerIdFor(user.id);
  if (existing) return existing;
  const created = await stripe().customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } });
  // ignoreDuplicates: if two requests race, the first saved customer wins and both use it
  await supabaseAdmin().from("subscriptions").upsert(
    { user_id: user.id, stripe_customer_id: created.id, status: "incomplete" },
    { onConflict: "user_id", ignoreDuplicates: true }
  );
  return (await customerIdFor(user.id)) ?? created.id;
}

async function checkout(user: { id: string; email: string | null }, price: string): Promise<never> {
  const customer = await customerFor(user);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    customer,
    client_reference_id: user.id,
    subscription_data: { metadata: { user_id: user.id } }, // the webhook maps the subscription back with this
    allow_promotion_codes: true,
    success_url: `${siteUrl()}/account?upgraded=1`,
    cancel_url: `${siteUrl()}/pricing`,
  });
  redirect(session.url!);
}

// A failed card leaves past_due/unpaid (treated as Free), but the old subscription still retries:
// a second checkout would charge them twice, so they fix the card in the portal instead
async function sendToPortalIfPastDue(userId: string) {
  const { data } = await supabaseAdmin().from("subscriptions").select("status").eq("user_id", userId).maybeSingle();
  if (data && ["past_due", "unpaid"].includes(data.status)) await openBillingPortal();
}

export async function startCheckout() {
  if (!billingEnabled) redirect("/pricing");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/pricing");
  if (viewer.pro) redirect("/account");
  await sendToPortalIfPastDue(viewer.user.id);
  await checkout(viewer.user, process.env.STRIPE_PRICE_ID!);
}

// Pro subscribers move their existing subscription to the API price (charged the difference now),
// so nobody pays for both plans; everyone else checks out for the API price
export async function startApiCheckout() {
  if (!apiBillingEnabled) redirect("/pricing");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/pricing");
  if (viewer.api) redirect("/account");
  await sendToPortalIfPastDue(viewer.user.id);

  const { data } = await supabaseAdmin().from("subscriptions").select("stripe_subscription_id, status").eq("user_id", viewer.user.id).maybeSingle();
  const found = data && ["active", "trialing"].includes(data.status) && data.stripe_subscription_id
    ? await stripe().subscriptions.retrieve(data.stripe_subscription_id)
    : null;
  // the DB can lag Stripe (webhook delay): a subscription already cancelled there can't be updated
  const current = found && ["active", "trialing"].includes(found.status) ? found : null;
  if (!current) return checkout(viewer.user, process.env.STRIPE_API_PRICE_ID!);

  await stripe().subscriptions.update(current.id, {
    items: [{ id: current.items.data[0].id, price: process.env.STRIPE_API_PRICE_ID! }],
    proration_behavior: "always_invoice",
    payment_behavior: "pending_if_incomplete", // a declined upgrade charge leaves Pro untouched, not past_due
  });
  redirect("/account?upgraded=1"); // the webhook flips the plan within seconds
}

// ─── API keys: the API server stores them; only API-plan users may hold any ───

export type KeyState = { ok: boolean; message: string; key?: string } | null;

export async function createKey(): Promise<KeyState> {
  const viewer = await getViewer();
  if (!viewer.user || !viewer.api) return { ok: false, message: "API keys come with the API plan." };
  try {
    const { key } = await api<{ key: string }>("/api/keys", { userId: viewer.user.id });
    revalidatePath("/account");
    return { ok: true, message: "Copy this key now. It won't be shown again.", key };
  } catch (e) {
    return { ok: false, message: e instanceof ApiError && e.status === 409 ? "You have 3 keys already. Revoke one first." : "Could not create a key just now. Try again." };
  }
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

export async function followWhale(formData: FormData) {
  const wallet = String(formData.get("wallet") ?? "");
  const back = /^0x[0-9a-fA-F]{40}$/.test(wallet) ? `/whales/${wallet}` : "/account";
  const user = await proUser(back);
  try {
    await api("/api/alerts/follows", { userId: user.id, wallet, minUsd: Number(formData.get("minUsd") ?? 1000) });
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) redirect("/account?follows=full"); // at the 20-whale limit
    throw e;
  }
  revalidatePath(back);
  revalidatePath("/account");
}

export async function unfollowWhale(formData: FormData) {
  const user = await proUser("/account");
  const wallet = String(formData.get("wallet") ?? "");
  await api(`/api/alerts/follows?${new URLSearchParams({ userId: user.id, wallet })}`, undefined, "DELETE");
  revalidatePath(`/whales/${wallet}`);
  revalidatePath("/account");
}

export async function revokeKey(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/account");
  const prefix = String(formData.get("prefix") ?? "");
  // userId scopes the delete server-side, so a forged prefix can only ever hit the viewer's own keys
  await api(`/api/keys?${new URLSearchParams({ userId: viewer.user.id, prefix })}`, undefined, "DELETE");
  revalidatePath("/account");
}

export async function openBillingPortal() {
  if (!billingEnabled) redirect("/account");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/account");
  const customer = await customerIdFor(viewer.user.id);
  if (!customer) redirect("/pricing");
  const portal = await stripe().billingPortal.sessions.create({ customer, return_url: `${siteUrl()}/account` });
  redirect(portal.url);
}
