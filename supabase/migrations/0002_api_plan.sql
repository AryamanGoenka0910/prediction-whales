-- Which plan the user's subscription is on: 'pro' (the site) or 'api' (the site plus API keys).
-- Written only by the Stripe webhook, from the subscription's price.
alter table public.subscriptions add column if not exists plan text not null default 'pro';
