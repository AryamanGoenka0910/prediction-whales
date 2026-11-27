# Prediction Whales

Dashboard for the signals API in `../mentions-leaderboard`. The page fetches signals on the server
(`lib/signals.ts`), so the API key never reaches the browser.

Copy `.env.example` to `.env.local` and fill in the values. Only the two `SIGNALS_*` lines are required;
without Supabase and Stripe the site runs with everyone on the Free plan.

Start the backend first (`API_KEY=... npm run serve` in `../mentions-leaderboard`), then `npm run dev` here.
`npm test` runs the unit tests.

## Accounts and Pro

1. **Supabase:** create a project, then run `supabase/migrations/0001_subscriptions.sql` in its SQL editor.
   Under Authentication → URL Configuration add `<SITE_URL>/auth/callback` as a redirect URL.
2. **Stripe:** create a product with a monthly price and put its id in `STRIPE_PRICE_ID`. Add a webhook endpoint at
   `<SITE_URL>/api/stripe/webhook` for `customer.subscription.created`, `.updated` and `.deleted`, and put its
   signing secret in `STRIPE_WEBHOOK_SECRET`. Turn on the customer portal so Pro users can cancel.
3. What Free and Pro get is set in `lib/plan.ts` (`FREE_DELAY_HOURS`, `FREE_SIGNAL_LIMIT`, `FREE_ROWS`) and enforced on
   the server, so gated data never reaches the browser.

---
