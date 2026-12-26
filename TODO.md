# Prediction Whale — TODO

Two codebases: **UI** is this repo, **API** is `../mentions-leaderboard`.

## Open from the deploy check (Dec 25, 2026)

Results for this project from `CHECKBEFOREDEPLOY.md`. Everything else on the first two lists passed or doesn't apply.
The paywall section hasn't been run on this project yet.

Code:
- [ ] Cap email length before `isEmail` in `lib/format.ts` runs: 80,000 characters took 11 seconds. **Do this first**
- [ ] Count password length in bytes, not characters
- [ ] **API** Remove the unused `trust proxy` setting
- [ ] Lookups accept only our own names, not built-in ones like `constructor` (harmless today)
- [ ] Per-person limit on signed-in actions

Settings:
- [ ] Supabase: IP address forwarding on; `{{ .Token }}` in the Confirm sign up email; custom SMTP with a send limit; on a
      paid plan, spend cap and leaked password protection
- [ ] Turnstile: site key on the site first, then the secret in Supabase; allow the live domain
- [ ] Vercel spending limit; API host billing alert

By hand:
- [ ] Sign up with a real email and enter the code
- [ ] Listen to a page or two with VoiceOver

## Free tier — do now

Goal: a public site worth visiting daily, that also proves whether the signals work.

### Before anyone sees it

- [x] **API** Cut the noise: drop signals under a minimum whale capital ($1,000 combined) and under 5¢. Took the feed from 235 signals to 57. Thresholds are `MIN_PRICE` and `MIN_WHALE_CAPITAL` in `src/main.ts`.
- [x] **API** Stop elections flooding the feed. The price floor fixed it (elections 22, crypto 22 of 57), so no per-event cap was added. Revisit if one event crowds the top again.
- [x] **UI** Trade links: all 28 event slugs in the feed exist on Polymarket (checked against their events API). Still worth clicking two or three by eye.
- [ ] **UI** Click through every page by hand: tab switching, column sorting, search, row expand, phone width.
- [x] **Legal** Read Polymarket's terms (Aug 11, 2026). "Market data distributors" need their written agreement, and the terms don't define that.
- [ ] **Legal** Get Polymarket's written permission before charging for Pro.
- [x] **UI** Risk disclaimer page (`/disclaimer`), linked in the footer.
- [ ] **UI** Terms of service, and contact details in the footer. Needs your business name and contact address, and a legal read.

### Track record (the reason to trust it, and later the sales pitch)

- [x] **API** First-flagged time and price per signal, read from `conviction_snapshots`.
- [x] **API** Resolution check after every refresh (`src/track-record.ts`). Not yet seen working on a real settlement: nothing has resolved since tracking began on Nov 17, 2026.
- [x] **API** `GET /api/track-record`: hit rate and average return, overall, by category and by conviction band.
- [x] **UI** Track Record tab: built, then taken down Dec 2026. The API still records results; bring the page back, losers included, at about 100 settled signals.
- [x] **UI** "Flagged N days ago at X¢" on each signal row.
- [x] **API** Live price for open signals that have dropped out of the feed. Until then their return uses the last price seen.

### Ship it

- [ ] **API** Deploy to a host with a persistent disk. Set `API_KEY`, `DATA_DIR`, `NODE_ENV=production`.
- [ ] **UI** Deploy. Set `SIGNALS_API_URL` and `SIGNALS_API_KEY`.
- [x] **Both** Commit. Neither project's work is committed, and the API folder is not a git repo at all.
- [ ] **UI** Analytics, so you know which tabs and signals people use.

### Nice to have

- [x] **UI** Whale profile page (`/whales/[wallet]`): their signals and stats.
- [x] **UI** Card layout for the signals table on phones (it scrolls sideways today).
- [x] **UI** Price sparkline per signal (last 3 days of refreshes).
- [x] **UI** Filters saved in the URL so a view can be shared. Done on every filtered page.

## Match PolyTracker (polytrackerapp.com), then pass it

What they have, from their public pages on Nov 17, 2026. Their pricing was not readable, and their
whale-move and analytics pages were showing "no data" at the time. Build order is top to bottom.

- [x] **Leaderboard tab.** Top traders by PnL and volume, with 24h / 7d / 30d / all-time filters and category filter. Polymarket's leaderboard API already serves this; we only call the monthly one today.
- [x] **Whale moves feed** (`/moves`). Built from each scored trader's latest 50 trades per refresh, kept 30 days. Filters: size, window, side, category, search.
- [ ] **Telegram alerts.** *Deferred by you for now.* "Trader move" and "price hits X" alerts. Needs a Telegram bot token from you. Ours already does Discord for a single global watchlist.
- [ ] **Browser push alerts.** *Deferred by you for now.*
- [x] **Market sentiment.** Buy vs sell split per category and per market side on `/analytics`.
- [x] **Smart money flow.** Flow over time plus biggest net buying and selling on `/analytics`.
- [x] **Category analytics.** Leaderboard category filter and the by-category split on `/analytics`.
- [x] **Activity heatmap.** Weekday by hour on `/analytics`.
- [x] **Trader scores on the leaderboard.** We already compute a quality score; theirs is win rate, ROI and consistency.
- [ ] **Weekly email digest.** *Deferred by you for now.* Needs an email provider.

Already ahead of them: per-signal trader breakdown with entries and sizes, a published
methodology, and a noise floor on signals. Planned and not on their site: the mentions tab.

## Paid tier (Pro $15/month)

Do not start until the track record shows the signals are worth paying for.

### Plumbing

- [x] Accounts: Supabase sign-in with password, Google or Telegram (`/login`, `/signup`, `/account`), session refresh in `proxy.ts`.
- [x] Stripe subscription: checkout, billing portal, webhook → `subscriptions` table (`supabase/migrations/0001_subscriptions.sql`).
- [x] Free/Pro gate, enforced on the server (`lib/plan.ts`): signals and moves 4h late and top 10 on Free; profile and market tables cut to 5 rows.
- [x] **You:** Supabase project, Stripe products (Pro $15, test mode) and `.env.local` done. Still to do: the production webhook endpoint and the customer portal in the Stripe dashboard.
- [ ] Deploy (API needs a persistent disk for its SQLite file; back it up).
- [ ] Per-user watchlist: needs a product decision first, see `PLAN.md`.

### Shipped in Phase 1

- [x] Signal badges: new, whales adding, whales exiting, below whale entry; filterable.
- [x] Trader profiles (`/whales/[wallet]`): 30-day P&L chart, stats, open positions, recent trades, live signals.
- [x] Market pages (`/markets/[conditionId]`): price chart with whale trades marked, top holders with P&L, whale moves, signal.
- [x] Quality score on the leaderboard.
- [x] Signals and Moves filters kept in the URL.

### Next

- [x] **Signals:** count a trader only on their net side when they hold both sides of a market. Market makers holding both sides currently count toward both signals.
- [x] **Profiles:** group both legs of a hedged market into one row with "pays $X if A / $Y if B".

### Pro features, in build order

1. [ ] **Alerts.** New signal formed, whale added, whale trimmed or exited. Exit and trim detection and Discord delivery already exist in `monitor.ts`; make them per user and add Telegram or email.
2. [x] **Follow a whale.** Alerts on one trader's moves, plus their full position history.
3. [ ] **Track record.** Deferred until about 100 signals have settled.
4. [ ] **Mentions tab.** Earnings-call word markets priced from historical base rates, using the approach in `../python-mentions/predict_mentions.ipynb`, not the OpenAI over/underpriced script. Needs transcripts for far more than the three companies on hand. Plan in `PLAN.md`.

### Free vs Pro

| | Free | Pro |
|---|---|---|
| Signals | Delayed, top 10 | Real time, full table |
| Alerts | None | New signals, entries, exits |
| Whales | Leaderboard | Profiles, follow |
