# Prediction Whales — TODO

Two codebases: **UI** is this repo, **API** is `../mentions-leaderboard`.

## Free tier — do now

Goal: a public site worth visiting daily, that also proves whether the signals work.

### Before anyone sees it

- [x] **API** Cut the noise: drop signals under a minimum whale capital ($1,000 combined) and under 5¢. Took the feed from 235 signals to 57. Thresholds are `MIN_PRICE` and `MIN_WHALE_CAPITAL` in `src/main.ts`.
- [x] **API** Stop elections flooding the feed. The price floor fixed it (elections 22, crypto 22 of 57), so no per-event cap was added. Revisit if one event crowds the top again.
- [x] **UI** Trade links: all 28 event slugs in the feed exist on Polymarket (checked against their events API). Still worth clicking two or three by eye.
- [ ] **UI** Click through every page by hand: tab switching, column sorting, search, row expand, phone width.
- [ ] **Legal** Read Polymarket's API terms for commercial use of their data.
- [x] **UI** Risk disclaimer page (`/disclaimer`), linked in the footer.
- [ ] **UI** Terms of service, and contact details in the footer. Needs your business name and contact address, and a legal read.

### Track record (the reason to trust it, and later the sales pitch)

- [x] **API** First-flagged time and price per signal, read from `conviction_snapshots`.
- [x] **API** Resolution check after every refresh (`src/track-record.ts`). Not yet seen working on a real settlement: nothing has resolved since tracking began on Nov 17, 2026.
- [x] **API** `GET /api/track-record`: hit rate and average return, overall, by category and by conviction band.
- [x] **UI** Track Record tab with those numbers and a table of past signals.
- [x] **UI** "Flagged N days ago at X¢" on each signal row.
- [ ] **API** Live price for open signals that have dropped out of the feed. Until then their return uses the last price seen.

### Ship it

- [ ] **API** Deploy to a host with a persistent disk. Set `API_KEY`, `DATA_DIR`, `NODE_ENV=production`.
- [ ] **UI** Deploy. Set `SIGNALS_API_URL` and `SIGNALS_API_KEY`.
- [ ] **Both** Commit. Neither project's work is committed, and the API folder is not a git repo at all.
- [ ] **UI** Analytics, so you know which tabs and signals people use.
- [x] **UI** "Get alerts when Pro launches" email capture on the home page. Emails land in the `waitlist` table of the API's SQLite file. Submit one yourself to confirm the form end to end.

### Nice to have

- [ ] **UI** Whale profile page (`/whales/[wallet]`): their signals and stats.
- [ ] **UI** Card layout for the signals table on phones (it scrolls sideways today).
- [ ] **UI** Conviction-over-time sparkline per signal (`GET /api/signals/:conditionId/history` already exists).
- [ ] **UI** Filters saved in the URL so a view can be shared.

## Match PolyTracker (polytrackerapp.com), then pass it

What they have, from their public pages on Nov 17, 2026. Their pricing was not readable, and their
whale-move and analytics pages were showing "no data" at the time. Build order is top to bottom.

- [ ] **Leaderboard tab.** Top traders by PnL and volume, with 24h / 7d / 30d / all-time filters and category filter. Polymarket's leaderboard API already serves this; we only call the monthly one today.
- [ ] **Whale moves feed.** A timeline of large position changes (opened, added, trimmed, exited) with size filters ($1K, $5K, $10K, $50K) and time windows. Needs the API to save each tracked trader's positions every refresh and diff them. This also feeds alerts.
- [ ] **Telegram alerts.** "Trader move" and "price hits X" alerts. Needs a Telegram bot token from you. Ours already does Discord for a single global watchlist.
- [ ] **Browser push alerts.**
- [ ] **Market sentiment.** Buy/sell ratio from top traders per market. Comes from the same position diffs.
- [ ] **Smart money flow.** Capital in and out per market over time. Same source.
- [ ] **Category analytics.** Who leads each category. Mostly a view over the leaderboard data.
- [ ] **Activity heatmap.** Whale activity by hour and weekday. Same source as the moves feed.
- [ ] **Trader scores on the leaderboard.** We already compute a quality score; theirs is win rate, ROI and consistency.
- [ ] **Weekly email digest.** Needs an email provider; the waitlist table already collects addresses.

Already ahead of them: a public track record, per-signal trader breakdown with entries and sizes, a published
methodology, and a noise floor on signals. Planned and not on their site: Kalshi price parity, the mentions tab.

## Paid tier — later ($5–9/month)

Do not start until the track record shows the signals are worth paying for.

### Plumbing

- [ ] Accounts (login).
- [ ] Stripe subscription, with a webhook that sets a `plan` on the user.
- [ ] **API** Per-user data. The watchlist is one global list today.
- [ ] Gate the free tier: signals delayed a few hours and limited to the top 10; Pro gets real time and the full table.

### Pro features, in build order

1. [ ] **Alerts.** New signal formed, whale added, whale trimmed or exited. Exit and trim detection and Discord delivery already exist in `monitor.ts`; make them per user and add Telegram or email.
2. [ ] **Follow a whale.** Alerts on one trader's moves, plus their full position history.
3. [ ] **Full track record.** Per-signal history and CSV export. The summary stays free.
4. [ ] **Kalshi price parity.** Show the Kalshi price beside each Polymarket signal. Needs a way to match the same event across both venues. First confirm whether Kalshi exposes trader positions; the assumption is that it does not.
5. [ ] **Mentions tab.** Earnings-call word markets priced from historical base rates, using the approach in `../python-mentions/predict_mentions.ipynb`, not the OpenAI over/underpriced script. Needs transcripts for far more than the three companies on hand.
6. [ ] **API access** as a higher tier, once the endpoints are stable.

### Free vs Pro

| | Free | Pro |
|---|---|---|
| Signals | Delayed, top 10 | Real time, full table |
| Track record | Summary | Full history, export |
| Alerts | None | New signals, entries, exits |
| Whales | Leaderboard | Profiles, follow |
| Kalshi prices | No | Yes |
