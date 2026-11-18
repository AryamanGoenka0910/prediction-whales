-- One row per user who has started checkout. Written only by the Stripe webhook (service role);
-- each user may read their own row to know whether they are Pro.
create table if not exists public.subscriptions (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id     text unique,
  stripe_subscription_id text,
  status                 text not null,   -- Stripe's status: active, trialing, past_due, canceled, ...
  updated_at             timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "read own subscription" on public.subscriptions;
create policy "read own subscription" on public.subscriptions
  for select using (auth.uid() = user_id);
