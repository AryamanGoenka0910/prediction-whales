# Check before deploy

Go through this before every launch-sized deploy. Boxes are ticked only when checked, with the date.
"Site" is this repo; "API" is `../mentions-leaderboard`.

## Spend caps

Nothing in the code runs up a per-use bill today: Polymarket's data and the Telegram bot are free. Caps live in the
hosting accounts.

- [ ] Vercel: spending limit set, with an email alert
- [ ] API host: fixed-size server, billing alert on (an alert warns; it does not stop charges)
- [ ] Supabase: on a paid plan, the spend cap is on
- [ ] Email sender: monthly or daily send limit set
- [ ] Any new paid service has a cap before its key goes in

## Rate limits

- [x] Polymarket calls: page loads share a limit per minute, `missBudget` in the API's `src/utils/fetch.ts` (Dec 25, 2026)
- [x] Each user can follow at most 20 traders and 20 markets (Dec 25, 2026)
- [ ] Turnstile: site key in `TURNSTILE_SITE_KEY` first, then the secret in Supabase. The other order locks everyone out
- [ ] Turnstile allows the live domain
- [ ] Supabase → Authentication → Rate Limits: IP address forwarding on, and `SUPABASE_SERVICE_ROLE_KEY` starts with `sb_secret_`
- [ ] Per-person limit on signed-in actions (not built)

## Keyboard and alt text

Last checked Dec 25, 2026: every page below, at 1280px and 375px, signed out and signed in (Free and Pro). Recheck after any design change.

- [x] Every page works with Tab, Enter, Space and arrow keys, and focus is always visible
- [x] Every image has alt text, or `alt=""` when the text beside it says the same
- [x] Charts show their numbers without a mouse: arrow keys on line charts, "Show the numbers" on Analytics
- [x] An axe scan (free browser extension) is clean
- [ ] Listened to once with a real screen reader (VoiceOver: Cmd + F5)

## Database access (RLS)

- [x] RLS on for every table in Supabase's `public` schema (Dec 25, 2026)
- [x] Signed out, all three tables return no rows (Dec 25, 2026)
- [ ] Supabase → Advisors → Security: nothing new. Known and harmless: `rls_auto_enable` (it can't be called directly),
      and "no policy" on `billing_operations` and `stripe_events` (server only, on purpose)
- [ ] Leaked password protection on (needs a paid plan)
- [ ] API: `API_KEY` set and the same as the site's `SIGNALS_API_KEY`

## Consent for emails and messages

- [x] Telegram alerts start only after the user connects and presses Start; `/stop` ends them (Dec 25, 2026)
- [x] Sign-up needs the terms box ticked, and the email address confirmed (Dec 25, 2026)
- [ ] Only account emails are sent. Marketing email needs its own opt-in and an unsubscribe link first
- [ ] No text messages without separate written consent
- [ ] Sign-up uses a 6-digit email code instead of a link (not built)

## Nothing triggers itself

- [x] Database: the only trigger turns on RLS for new tables (Dec 25, 2026)
- [x] API: refreshes can't overlap (Dec 25, 2026)
- [x] Stripe webhook: a repeated event is saved once (Dec 25, 2026)
- [x] Leaderboard reloads itself at most 10 times (Dec 25, 2026)
- [ ] Any new trigger, webhook, timer or `useEffect` can't cause itself to run again
