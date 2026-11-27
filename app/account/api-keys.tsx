"use client";

import { useActionState } from "react";
import { createKey, revokeKey } from "../account-actions";

export interface KeyRow { prefix: string; createdAt: string; lastUsedAt: string | null; requests: number }

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Never");
const button = "inline-flex h-9 cursor-pointer items-center rounded-md px-3 text-sm font-semibold transition-colors duration-150 disabled:cursor-wait disabled:opacity-60";

export function ApiKeys({ keys, baseUrl }: { keys: KeyRow[]; baseUrl: string }) {
  const [state, action, pending] = useActionState(createKey, null);

  return (
    <section aria-labelledby="api-keys" className="space-y-3 rounded-lg border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="api-keys" className="font-semibold">API keys</h2>
        <form action={action}>
          <button type="submit" disabled={pending || keys.length >= 3} className={`${button} bg-brand text-white hover:bg-brand/85`}>
            {pending ? "Creating…" : "Create key"}
          </button>
        </form>
      </div>

      {state && (
        <div role={state.ok ? "status" : "alert"} className={`rounded-md border p-3 text-sm ${state.ok ? "border-accent/40 bg-accent/10" : "border-no/40 text-no"}`}>
          <p>{state.message}</p>
          {state.key && (
            <code className="mt-2 block select-all break-all rounded bg-bg px-2 py-1.5 font-mono text-[13px]">{state.key}</code>
          )}
        </div>
      )}

      {keys.length === 0 ? (
        <p className="text-sm text-dim">No keys yet. You can hold up to 3.</p>
      ) : (
        <ul className="divide-y divide-line/70 text-sm">
          {keys.map((k) => (
            <li key={k.prefix} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <code className="font-mono">{k.prefix}…</code>
                <span className="text-xs text-dim">created {day(k.createdAt)}</span>
                <span className="text-xs text-dim">last used {day(k.lastUsedAt)}</span>
                <span className="text-xs text-dim">{k.requests.toLocaleString("en-US")} requests</span>
              </span>
              <form action={revokeKey}>
                <input type="hidden" name="prefix" value={k.prefix} />
                <button type="submit" className={`${button} border border-line text-no hover:bg-raised`}>Revoke</button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-dim hover:text-fg">How to call it</summary>
        <pre className="mt-2 overflow-x-auto rounded bg-bg p-3 font-mono text-[13px]">{`curl ${baseUrl}/v1/signals \\
  -H "Authorization: Bearer YOUR_KEY"

GET /v1/signals              every live signal, strongest first
GET /v1/signals?market=X     one category (crypto, politics, sports, …)
GET /v1/track-record         hit rate, returns, and every past signal

60 requests a minute per key. Signals refresh every 30 minutes.`}</pre>
      </details>
    </section>
  );
}
