"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Send } from "lucide-react";
import { Captcha } from "./captcha";
import { agreeToTerms, confirmEmail, resendCode, sendReset, setPassword, signIn, signInWith, signUp, type FormState } from "./auth-actions";

const field = "mt-1 h-11 w-full rounded-md border border-dim/55 bg-bg px-3 text-sm placeholder:text-dim";
const submit = "h-11 w-full cursor-pointer rounded-md bg-brand text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 disabled:cursor-wait disabled:opacity-60";
const link = "font-medium text-accent underline-offset-4 hover:underline";

const Problem = ({ state }: { state: FormState }) => state && !state.ok && <p role="alert" className="text-sm text-no">{state.message}</p>;
const Done = ({ children }: { children: React.ReactNode }) => <p role="status" className="rounded-lg border border-yes/40 bg-yes/10 p-4 text-sm">{children}</p>;

const Email = ({ value }: { value?: string }) => (
  <label className="block">
    <span className="text-sm font-medium">Email</span>
    <input type="email" name="email" required autoComplete="email" defaultValue={value} placeholder="you@example.com" className={field} />
  </label>
);

function Password({ isNew }: { isNew?: boolean }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{isNew ? "Password (8 or more characters)" : "Password"}</span>
      <input type="password" name="password" required minLength={isNew ? 8 : undefined} maxLength={72} autoComplete={isNew ? "new-password" : "current-password"} className={field} />
    </label>
  );
}

const Agree = () => (
  <label className="flex cursor-pointer items-start gap-3 text-sm text-dim">
    <input type="checkbox" name="agree" required className="mt-0.5 size-4 shrink-0 accent-brand" />
    <span>
      I agree to the <Link href="/terms" target="_blank" className={link}>Terms</Link> and <Link href="/privacy" target="_blank" className={link}>Privacy Policy</Link>.
      I&rsquo;m 18 or older and using this for myself, not for a fund, firm or data reseller.
    </span>
  </label>
);

const Google = () => (
  <svg aria-hidden viewBox="0 0 48 48" className="size-4">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

function Providers({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInWith, null);
  const cls = "flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border border-dim/55 text-sm font-semibold transition-colors duration-150 hover:bg-raised disabled:cursor-wait disabled:opacity-60";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <button type="submit" name="provider" value="google" disabled={pending} className={cls}><Google /> Continue with Google</button>
      <button type="submit" name="provider" value="telegram" disabled={pending} className={cls}><Send aria-hidden className="size-4 text-accent" /> Continue with Telegram</button>
      <Problem state={state} />
      <p className="flex items-center gap-3 text-xs text-dim before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
    </form>
  );
}

// The code from the sign-up email. Resending is its own form: it needs the bot check, entering a code doesn't
function CodeForm({ email, next, siteKey }: { email: string; next: string; siteKey?: string }) {
  const [state, action, pending] = useActionState(confirmEmail, null);
  const [sent, resend, sending] = useActionState(resendCode, null);
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="text-sm font-medium">Code from the email</span>
          <input name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={12} className={`${field} font-mono text-lg tracking-widest`} />
        </label>
        <Problem state={state} />
        <button type="submit" disabled={pending} className={submit}>{pending ? "Checking…" : "Confirm email"}</button>
      </form>
      <form action={resend} className="space-y-3">
        <input type="hidden" name="email" value={email} />
        <Captcha siteKey={siteKey} attempt={sent} />
        <Problem state={sent} />
        {sent?.ok && <p role="status" className="text-sm text-yes">{sent.message}</p>}
        <button type="submit" disabled={sending} className={`cursor-pointer text-sm ${link}`}>{sending ? "Sending…" : "Send a new code"}</button>
      </form>
    </div>
  );
}

export function SignInForm({ next, siteKey }: { next: string; siteKey?: string }) {
  const [state, action, pending] = useActionState(signIn, null);
  if (state?.confirm) return <div className="space-y-4"><p role="status" className="text-sm">{state.message}</p><CodeForm email={state.email!} next={next} siteKey={siteKey} /></div>;
  return (
    <div className="space-y-4">
      <Providers next={next} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <Email value={state?.email} />
        <Password />
        <Captcha siteKey={siteKey} attempt={state} />
        <Problem state={state} />
        <button type="submit" disabled={pending} className={submit}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="flex flex-wrap justify-between gap-2 text-sm text-dim">
        <span>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`} className={link}>Create an account</Link></span>
        <Link href="/forgot-password" className={link}>Forgot password?</Link>
      </p>
    </div>
  );
}

export function SignUpForm({ next, siteKey }: { next: string; siteKey?: string }) {
  const [state, action, pending] = useActionState(signUp, null);
  const signInLink = <Link href={`/login?next=${encodeURIComponent(next)}`} className={link}>Sign in</Link>;
  if (state?.ok) return <div className="space-y-4"><Done>{state.message}</Done><CodeForm email={state.email!} next={next} siteKey={siteKey} /><p className="text-sm">{signInLink}</p></div>;
  return (
    <div className="space-y-4">
      <Providers next={next} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <Email value={state?.email} />
        <Password isNew />
        <Agree />
        <Captcha siteKey={siteKey} attempt={state} />
        <Problem state={state} />
        <button type="submit" disabled={pending} className={submit}>{pending ? "Creating…" : "Create account"}</button>
      </form>
      <p className="text-sm text-dim">Already have an account? {signInLink}</p>
    </div>
  );
}

export function ForgotForm({ siteKey }: { siteKey?: string }) {
  const [state, action, pending] = useActionState(sendReset, null);
  if (state?.ok) return <Done>{state.message}</Done>;
  return (
    <form action={action} className="space-y-4">
      <Email value={state?.email} />
      <Captcha siteKey={siteKey} attempt={state} />
        <Problem state={state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Sending…" : "Email me a reset link"}</button>
      <p className="text-sm"><Link href="/login" className={link}>Back to sign in</Link></p>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, null);
  return (
    <form action={action} className="space-y-4">
      <Password isNew />
      <Problem state={state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}

export function AgreeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(agreeToTerms, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Agree />
      <Problem state={state} />
      <button type="submit" disabled={pending} className={submit}>{pending ? "Saving…" : "Agree and continue"}</button>
    </form>
  );
}
