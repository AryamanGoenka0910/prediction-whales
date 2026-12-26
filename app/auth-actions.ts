"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authEnabled, getViewer, safePath, siteUrl, supabaseAdmin, supabaseServer } from "@/lib/plan";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { emailCode, isEmail } from "@/lib/format";
import { mayResetPassword } from "@/lib/reset";
import { mustAgree } from "@/lib/terms";
import { LEGAL } from "./legal";

export type FormState = { ok: boolean; message: string; email?: string; confirm?: boolean } | null; // confirm: ask for the emailed code next

const OFF: FormState = { ok: false, message: "Sign-in isn't set up on this server yet." };
const NOT_SAVED = "Could not save it just now, so your password hasn't changed. Try again in a minute.";
const NOT_CHECKED = "Finish the \"are you human\" check, then try again.";
const captcha = (form: FormData) => String(form.get("cf-turnstile-response") ?? "") || undefined;
const callback = (next: string) => `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;

// Saved where only the server can write it. proxy.ts holds back any account without the current version.
async function saveAgreement(userId: string) {
  const { error } = await supabaseAdmin().auth.admin.updateUserById(userId, {
    app_metadata: { terms: LEGAL.LAST_UPDATED, terms_at: new Date().toISOString() },
  });
  if (error) throw error;
}

function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters for your password.";
  return password.length > 72 ? "Use at most 72 characters for your password." : null;
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const email = String(formData.get("email") ?? "").trim(), password = String(formData.get("password") ?? "");
  if (!isEmail(email)) return { ok: false, message: "Enter a valid email address.", email };
  const problem = passwordProblem(password);
  if (problem) return { ok: false, message: problem, email };
  if (formData.get("agree") !== "on") return { ok: false, message: "Agree to the terms to create an account.", email };

  const next = safePath(formData.get("next"), "/dashboard");
  const { data, error } = await (await supabaseServer(true)).auth.signUp({ email, password, options: { captchaToken: captcha(formData) } });
  if (error) {
    return {
      ok: false, email,
      message: error.code === "weak_password" ? "That password is too easy to guess. Try a longer one."
        : error.code === "captcha_failed" ? NOT_CHECKED
        : error.status === 429 ? "Too many tries. Wait a few minutes, then try again."
        : "Could not create your account just now. Try again in a minute.",
    };
  }
  // For an address that already has an account Supabase returns a made-up user with no identities
  if (data.user?.identities?.length) {
    // not fatal: without it they are asked to agree after signing in
    await saveAgreement(data.user.id).catch((e) => console.error("[auth] agreement not saved", e));
  }
  if (data.session) redirect(next); // email confirmation is switched off in Supabase
  return { ok: true, confirm: true, email, message: `We emailed a code to ${email}. No email? You may already have an account: sign in or reset your password.` };
}

export async function confirmEmail(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const email = String(formData.get("email") ?? "").trim(), token = emailCode(formData.get("code"));
  if (!token) return { ok: false, message: "Enter the code from the email. It is numbers only." };
  const { data, error } = await (await supabaseServer(true)).auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.user) {
    return {
      ok: false,
      message: error?.status === 429 ? "Too many tries. Wait a few minutes, then try again."
        : error?.code === "otp_expired" ? "That code is wrong or too old. Check it, or send a new one."
        : "Could not check the code just now. Try again in a minute.",
    };
  }
  enter(formData, data.user.app_metadata);
}

export async function resendCode(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const { error } = await (await supabaseServer(true)).auth.resend({ type: "signup", email: String(formData.get("email") ?? "").trim(), options: { captchaToken: captcha(formData) } });
  if (!error) return { ok: true, message: "A new code is on its way. Only the newest one works." };
  return {
    ok: false,
    message: error.code === "captcha_failed" ? NOT_CHECKED
      : error.status === 429 ? "Wait a minute before asking for another code."
      : "Could not send a code just now. Try again in a minute.",
  };
}

// Signed in: on to where they were going
function enter(formData: FormData, appMetadata: Record<string, unknown>): never {
  revalidatePath("/", "layout"); // drop pages the browser cached while signed out
  const next = safePath(formData.get("next"), "/dashboard");
  // Straight to /welcome: letting proxy.ts bounce this redirect leaves the old address in the bar, and the form
  // there would then post to a page that is held back
  redirect(mustAgree(next, appMetadata) ? `/welcome?next=${encodeURIComponent(next)}` : next);
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const email = String(formData.get("email") ?? "").trim();
  const { data, error } = await (await supabaseServer(true)).auth.signInWithPassword({ email, password: String(formData.get("password") ?? ""), options: { captchaToken: captcha(formData) } });
  if (error) {
    return {
      ok: false, email, confirm: error.code === "email_not_confirmed",
      message: error.code === "email_not_confirmed" ? "Confirm your email first. Enter the code we sent when you signed up, or send a new one."
        : error.code === "captcha_failed" ? NOT_CHECKED
        : error.status === 429 ? "Too many tries. Wait a few minutes, then try again."
        : error.code === "invalid_credentials" ? "Wrong email or password."
        : "Could not sign you in just now. Try again in a minute.",
    };
  }
  enter(formData, data.user.app_metadata);
}

const PROVIDERS = { google: "google", telegram: "custom:telegram" } as const;

// Also creates the account on a first visit; proxy.ts then sends them to /welcome to agree to the terms
export async function signInWith(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const name = formData.get("provider") === "telegram" ? "telegram" : "google";
  const failed: FormState = { ok: false, message: `${name === "google" ? "Google" : "Telegram"} sign-in isn't available right now. Use your email instead.` };
  const { data, error } = await (await supabaseServer(true)).auth.signInWithOAuth({
    provider: PROVIDERS[name],
    options: { redirectTo: callback(safePath(formData.get("next"), "/dashboard")), skipBrowserRedirect: true },
  });
  if (error || !data.url) return failed;
  // A provider that is off in Supabase answers with raw JSON instead of a redirect; don't send anyone there
  const probe = await fetch(data.url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!probe || probe.status < 300 || probe.status >= 400) return failed;
  redirect(data.url);
}

export async function sendReset(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!authEnabled) return OFF;
  const email = String(formData.get("email") ?? "").trim();
  if (!isEmail(email)) return { ok: false, message: "Enter a valid email address.", email };
  const { error } = await (await supabaseServer(true)).auth.resetPasswordForEmail(email, { redirectTo: callback("/reset-password"), captchaToken: captcha(formData) });
  if (error) return { ok: false, message: error.code === "captcha_failed" ? NOT_CHECKED : "Could not send the email just now. Try again in a few minutes.", email };
  return { ok: true, message: `If ${email} has an account, a link to set a new password is on its way. It works for 1 hour.` };
}

export async function setPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const { auth } = await supabaseServer(true);
  const [{ data: session }, { data: { user }, error: down }] = await Promise.all([auth.getClaims(), auth.getUser()]);
  if (isAuthRetryableFetchError(down)) return { ok: false, message: NOT_SAVED };
  if (!user || !mayResetPassword(session?.claims.amr, user.recovery_sent_at)) {
    return { ok: false, message: "This reset link is over an hour old or no longer valid. Ask for a new one." };
  }
  const password = String(formData.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { ok: false, message: problem };
  const { error } = await auth.updateUser({ password }); // Supabase also ends the account's other sessions
  if (error) {
    return {
      ok: false,
      message: error.code === "same_password" ? "That is already your password. Keep it, or pick a new one."
        : error.code === "weak_password" ? "That password is too easy to guess. Try a longer one."
        : NOT_SAVED,
    };
  }
  const { error: others } = await auth.signOut({ scope: "others" }); // again, in case that ever changes
  if (others) console.error("[auth] other sessions not ended", others);
  redirect("/dashboard");
}

export async function agreeToTerms(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer.user) redirect("/login");
  if (formData.get("agree") !== "on") return { ok: false, message: "Tick the box to continue." };
  try {
    await saveAgreement(viewer.user.id);
  } catch (e) {
    console.error("[auth] agreement not saved", e);
    return { ok: false, message: "Could not save that just now. Try again." };
  }
  redirect(safePath(formData.get("next"), "/dashboard"));
}

export async function signOut() {
  if (authEnabled) {
    const { auth } = await supabaseServer(true);
    const { error } = await auth.signOut();
    // Supabase unreachable: still sign this browser out, or a refresh would show them signed in
    if (error) await auth.signOut({ scope: "local" });
  }
  revalidatePath("/", "layout"); // drop pages the browser cached while signed in
  redirect("/");
}
