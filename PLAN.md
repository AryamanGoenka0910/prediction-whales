# Plan: work left after the product-gaps pass

For agents picking these up. Two repos, both on branch `product-gaps`:

- Site (Next.js): `prediction-whales-gaps/`, worktree of `prediction-whales`
- API (Express + SQLite): `mentions-leaderboard-gaps/`, worktree of `mentions-leaderboard`

Done on this branch: net-side signal counting, live prices for signals that left the feed,
quality Score column on the leaderboard, hedged legs grouped on profiles, phone cards for Signals.
Already built before (TODO was stale): URL filters on every page, Kalshi prices, follow a whale, API plan.

Running locally: API with `NODE_ENV=development PORT=8081 npx tsx src/server.ts` (no API key needed in dev);
site with `SIGNALS_API_URL=http://localhost:8081 npx next dev -p 3001`. `DEV_UNLOCK_PRO=1` shows Pro features.
A fresh site worktree needs `npx next typegen` before `tsc` passes. API data lives in `data/` (gitignored).
Tests: `npm test` in each repo. Commit one feature per commit.

---

## 1. Per-user watchlist: decide first, then build

**Status:** blocked on a product decision. Do not start until the owner picks an option.

Today `watchlist` (API, `src/db.ts`) is one global list of (wallet, market, side) positions that `monitor.ts`
polls for Discord alerts. The site never reads it. Per-user "follow a whale" with Telegram alerts already exists
(`follows` table, `followWhale` in the site's `app/account-actions.ts`).

Options to put to the owner:

- **A. Saved signals.** A user stars a signal (conditionId + outcome) and sees their starred list on `/account`
  with current price and return since starring. Smallest useful version.
- **B. A + alerts.** Also send a Telegram message when a starred signal's whales add, trim or exit.
  Reuses the exit/trim detection in `monitor.ts` and the Telegram delivery in `src/alerts/`.
- **C. Drop it.** Follows already cover "watch a trader"; remove the TODO line.

If A or B:

1. API: new table `saved_signals (user_id, condition_id, outcome, price_at_save, saved_at, PK(user_id, condition_id, outcome))`
   in `src/db.ts`, plus a limit like `MAX_FOLLOWS`. Endpoints next to `/api/alerts/follows` in `src/server.ts`,
   scoped by `userId` the same way. Leave the global `watchlist` table alone: Discord still uses it.
2. Site: server actions `saveSignal` / `unsaveSignal` in `app/account-actions.ts` following `followWhale`
   (gate with `proUser`, or decide whether Free gets a few). A star button in `app/signals-table.tsx`
   (table row and phone card) and on `/markets/[conditionId]`. A "Saved signals" section on `/account`.
3. Price: reuse the signal's current price from the feed; for ones that left it, `signal_prices` (added on this branch).
4. Tests: DB functions in the API tests; limit and ownership checks.

**Done when:** a signed-in user can star and unstar a signal, see it on `/account` after reload, and can't see or
change another user's list.

---

## 2. Mentions tab: earnings-call word markets

**Status:** ready to plan in detail; needs a data source decision and an API key from the owner.

Polymarket and Kalshi list "Will <CEO> say <word> on the earnings call?" markets. The idea: price each one from how
often the company has said that word on past calls (a base rate), and show the gap against the market price.

What exists, in `python-mentions/` (not a git repo):

- `get_previous_transcripts.py` pulls transcripts per quarter from Alpha Vantage (`EARNINGS_CALL_TRANSCRIPT`),
  2020–2025, into `<SYMBOL>_transcripts_final.json` (a list of `{symbol, quarter, transcript: [{speaker, title, content}]}`).
  Only AAPL, V and VZ have been pulled (24 calls each).
- `predict_mentions.ipynb` splits each call into prepared remarks vs Q&A, tags analysts vs management, counts regex
  matches per keyword, and takes the share of past calls with a mention as the probability (all calls, or the last N).
- `mentions.py` is the older OpenAI over/underpriced script. **Do not use it**; the owner chose the base-rate method.

Suggested build, in order:

1. **Pick the data source with the owner.** Alpha Vantage's free tier is 25 calls a day, so 24 quarters for 100
   companies is ~100 days. Paid plan or another provider (FMP, API Ninjas) changes the timeline. Needs a key in env.
2. **Find the markets.** In the API, list open Polymarket mention markets. `src/main.ts` already has a `mentions`
   entry in `MARKET_CONFIGS` (Polymarket's MENTIONS category, used for whale signals); reuse its matching, but list
   every open earnings-call market, not only ones whales hold. Parse company, word and
   call date out of each title. Log the titles that don't parse rather than guessing.
3. **Transcripts store.** A `transcripts` table in the API's SQLite (symbol, quarter, speaker, title, section, text),
   filled by a backfill script (`npm run transcripts -- AAPL`) that respects the provider's rate limit and skips
   quarters already stored.
4. **Base rate.** Port the notebook's logic to TypeScript in the API: management-only text, word-boundary match
   with the market's exact wording (and its plural/possessive), share of the last 8 and last 20 calls that mention it.
   Unit-test it against the AAPL file: the numbers must match the notebook's.
5. **Endpoint and page.** `GET /api/mentions`: each open market with price, base rate (8 and 20 calls), the gap,
   sample size, and the last few calls' yes/no. Site page `/mentions` in the nav, a table sortable by gap, with the
   sample size shown so a 3-call base rate isn't mistaken for a strong one. Decide Free vs Pro with the owner.
6. **Track it.** Save each market's base rate and price at first sight, and the outcome once resolved, so the
   method gets its own track record like signals do.

**Done when:** `/mentions` lists every open mention market whose company has 8+ stored calls, with base rate, price
and gap, and the base-rate numbers for AAPL match the notebook.

---

## Not in scope here

Launch work (deploy both apps, production Stripe webhook and customer portal, terms and contact details,
analytics, Polymarket API terms) and the alerts you deferred (price alerts, browser push, weekly digest) stay in
`TODO.md`.
