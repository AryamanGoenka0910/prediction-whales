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

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
