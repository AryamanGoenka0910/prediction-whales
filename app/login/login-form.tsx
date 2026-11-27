"use client";

import { useActionState } from "react";
import { sendMagicLink } from "../account-actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(sendMagicLink, null);

  if (state?.ok) {
    return <p role="status" className="rounded-lg border border-yes/40 bg-yes/10 p-4 text-sm">{state.message}</p>;
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          aria-describedby={state ? "login-error" : undefined}
          className="mt-1 h-11 w-full rounded-md border border-dim/55 bg-bg px-3 text-sm placeholder:text-dim"
        />
      </label>
      {state && <p id="login-error" role="alert" className="text-sm text-no">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full cursor-pointer rounded-md bg-brand text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
