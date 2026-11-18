"use server";

import { redirect } from "next/navigation";
import { authEnabled, getViewer, siteUrl, supabaseAdmin, supabaseServer } from "@/lib/plan";
import { billingEnabled, stripe } from "@/lib/stripe";

export type FormState = { ok: boolean; message: string } | null;

// Only same-site paths, so the sign-in link can't be used to bounce people to another site
const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/signals";
};

export async function sendMagicLink(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return { ok: false, message: "Sign-in isn't set up on this server yet." };
  const email = String(formData.get("email") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
  const next = safeNext(formData.get("next"));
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
  redirect("/");
}

async function customerIdFor(userId: string) {
  const { data } = await supabaseAdmin().from("subscriptions").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  return (data?.stripe_customer_id as string | null) ?? null;
}

export async function startCheckout() {
  if (!billingEnabled) redirect("/pricing");
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login?next=/pricing");
  if (viewer.pro) redirect("/account");

  const customer = await customerIdFor(viewer.user.id);
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
    ...(customer ? { customer } : { customer_email: viewer.user.email ?? undefined }),
    client_reference_id: viewer.user.id,
    subscription_data: { metadata: { user_id: viewer.user.id } }, // the webhook maps the subscription back with this
    allow_promotion_codes: true,
    success_url: `${siteUrl()}/account?upgraded=1`,
    cancel_url: `${siteUrl()}/pricing`,
  });
  redirect(session.url!);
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
