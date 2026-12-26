# Prediction Whale

Dashboard for the signals API in `../mentions-leaderboard`. The page fetches signals on the server
(`lib/signals.ts`), so the API key never reaches the browser.

Copy `.env.example` to `.env.local` and fill in the values. Only the two `SIGNALS_*` lines are required;
without Supabase and Stripe the site runs with everyone on the Free plan.

Start the backend first (`API_KEY=... npm run serve` in `../mentions-leaderboard`), then `npm run dev` here.
`npm test` runs the unit tests.

## Accounts and Pro

1. **Supabase:** create a project, then run the files in `supabase/migrations/` in order in its SQL editor.
   Under Authentication → URL Configuration add `<SITE_URL>/auth/callback` as a redirect URL.
   - **Google:** make a web OAuth client in Google Cloud with `<SUPABASE_URL>/auth/v1/callback` as its redirect URI,
     then paste its id and secret under Authentication → Providers → Google.
   - **Telegram:** in @BotFather's mini app pick the bot → Login Widget → switch to OpenID Connect, and add the same
     redirect URI. Then Authentication → Providers → New Provider: auto-discovery, identifier `custom:telegram`, issuer
     `https://oauth.telegram.org`, scopes `openid, profile`, and allow sign-in without an email.
   - **Bots:** add a Turnstile widget in Cloudflare (with `localhost` as a hostname too), put its site key in
     `TURNSTILE_SITE_KEY`, then its secret under Authentication → Attack Protection. Do it in that order: once Supabase
     requires the check, forms without it fail. Under Authentication → Rate Limits turn on IP address forwarding.
   - **Sign-up code:** under Authentication → Email Templates → Confirm sign up, replace the link with `{{ .Token }}`: the
     site asks for that code. Newer projects can only edit templates after custom SMTP is set up.
   - **Reset links:** keep Email OTP Expiration (Authentication → Providers → Email) at 3600 seconds or less. The site
     itself also refuses a reset more than an hour after the email was sent.
   - **Email:** Supabase's built-in mailer is only for testing. Set up custom SMTP before launch.
2. **Stripe:** checkout uses [Managed Payments](https://docs.stripe.com/payments/managed-payments): Stripe is the
   seller of record and handles sales tax, disputes and receipts. Turn it on under Settings → Managed Payments. Create
   the Pro product with an eligible tax code (the sandbox uses `txcd_10103000`), with a monthly and a
   yearly price, and put the price ids in the `STRIPE_PRICE_ID*` variables. The amounts shown are in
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
