<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Prediction Whales website

Next.js 16 site for the signals API in `../mentions-leaderboard`. Supabase handles sign-in, Stripe Managed Payments
handles billing. Setup is in `README.md`, settings in `.env.example`.

## Commands

Needs Node 22 or newer. Start the signals API first (see its `AGENTS.md`).

```bash
npm install
npm run dev              # port 3000
npx tsc --noEmit         # type check
npx eslint app lib       # lint
npm test                 # lib/*.test.ts
npm run build            # the signals API must be running, or the home page fails to build
```

If the dev server says an existing export "is not a function" after a merge, stop it, delete `.next/dev` and restart.

## Where things are

| Path | What it does |
| - | - |
| `lib/signals.ts` | Every call to the signals API, and its response types |
| `lib/plan.ts` | Who is Free or Pro, and what each one gets |
| `lib/checkout.ts`, `lib/stripe.ts` | Checkout, cancelling, syncing Stripe to Supabase |
| `app/api/stripe/webhook/route.ts` | Stripe webhook |
| `app/actions.ts`, `app/account-actions.ts`, `app/auth-actions.ts` | Server actions |
| `lib/terms.ts`, `proxy.ts` | Holds back accounts that haven't agreed to the current terms |
| `app/ui.tsx` | Shared components, and `LINKS`: the tabs and sub-tabs |
| `lib/format.ts` | Money, percent, cents and time formatting |
| `supabase/migrations/` | Database changes, numbered; add a new file, never edit an old one |

## Easy to get wrong

- **Gate paid data on the server.** Filter with `gateSignals` and `getViewer` before passing props. Anything handed to a
  client component reaches the browser, even if it isn't shown.
- **`DEV_UNLOCK_PRO=1` makes everyone Pro locally,** signed out too. Set it to `0` to see the Free version.
- **Deleting an account must close open checkouts first,** then cancel subscriptions (`stopBilling`). Otherwise someone
  can pay for an account that no longer exists.
- **A signal needs 3 or more scored whales on one side.** One whale's trade is not a signal; keep the wording clear.
- **Prices are written in two places:** the Stripe price ids in the env file and the amounts in `app/pricing/page.tsx`.
- **`LAST_UPDATED` in `app/legal.ts` is the terms version.** Change it and every account must agree again.
- **The Plans page lives at `/pricing`.** Keep that address; links and the Stripe flow use it.

## Rules

- Legal limits: individuals only, no raw data export or public API, no Polymarket logo, no Polymarket US data.
- Secrets stay on the server: no `NEXT_PUBLIC_` keys, no logging them, no returning them.
- Reuse `app/ui.tsx`, `lib/format.ts` and the colors in `app/globals.css` before adding new ones.
- Check pages at phone width (375px) as well as desktop.
- New page: add it to `LINKS` and give its `PageHeader` the matching `path`.
- Pre-launch: no backwards-compatibility shims.
- `launch-prep` is the main branch. Commit or push only when asked.
- Before finishing, run the type check, lint and tests. New logic needs a small test.
