"use client";

import { useActionState } from "react";
import { joinWaitlist } from "./actions";

export function Waitlist() {
  const [state, action, pending] = useActionState(joinWaitlist, null);

  if (state?.ok) {
    return <p role="status" className="mt-6 text-sm font-medium text-yes">{state.message}</p>;
  }

  return (
    <form action={action} className="mx-auto mt-6 max-w-md">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Email address</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            aria-describedby={state ? "waitlist-error" : undefined}
            className="h-11 w-full rounded-md border border-line bg-bg px-3 text-sm placeholder:text-dim"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="h-11 cursor-pointer rounded-md bg-brand px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "Saving…" : "Notify me"}
        </button>
      </div>
      {state && (
        <p id="waitlist-error" role="alert" className="mt-2 text-left text-sm text-no">
          {state.message}
        </p>
      )}
    </form>
  );
}
