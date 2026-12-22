# Prediction Whales

Dashboard for the signals API in `../mentions-leaderboard`. The page fetches signals on the server
(`lib/signals.ts`), so the API key never reaches the browser.

Copy `.env.example` to `.env.local` and fill in the values. Only the two `SIGNALS_*` lines are required;
without Supabase and Stripe the site runs with everyone on the Free plan.

Start the backend first (`API_KEY=... npm run serve` in `../mentions-leaderboard`), then `npm run dev` here.
`npm test` runs the unit tests.

## Accounts and Pro

1. **Supabase:** create a project, then run the files in `supabase/migrations/` in order in its SQL editor.
   Under Authentication → URL Configuration add `<SITE_URL>/auth/callback` as a redirect URL.
2. **Stripe:** checkout uses [Managed Payments](https://docs.stripe.com/payments/managed-payments): Stripe is the
   seller of record and handles sales tax, disputes and receipts. Turn it on under Settings → Managed Payments. Create
   the Pro and API products with an eligible tax code (the sandbox uses `txcd_10103000`), each with a monthly and a
   yearly price, and put the price ids in the `STRIPE_*PRICE_ID*` variables. The amounts shown are in
   `app/pricing/page.tsx`. Add a webhook endpoint at `<SITE_URL>/api/stripe/webhook` for
   `customer.subscription.created`, `.updated`, `.deleted`, and `checkout.session.completed`,
   `.async_payment_succeeded`, `.async_payment_failed`; put its signing secret in `STRIPE_WEBHOOK_SECRET`. Turn on
   the customer portal so subscribers can cancel.
3. **Countries:** new subscriptions are only sold where Stripe files the tax (`lib/countries.ts`). The visitor's country
   comes from the `x-vercel-ip-country` or `cf-ipcountry` header, so host on Vercel or behind Cloudflare; without either
   header nobody is blocked.
4. What Free and Pro get is set in `lib/plan.ts` (`FREE_DELAY_HOURS`, `FREE_SIGNAL_LIMIT`, `FREE_ROWS`) and enforced on
   the server, so gated data never reaches the browser.

---
