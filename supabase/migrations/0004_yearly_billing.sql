-- Billing period of the live subscription ('month' or 'year'), and a version so that a slower, older
-- webhook can't overwrite a newer one.
alter table public.subscriptions add column if not exists billing_interval text;
alter table public.subscriptions add column if not exists version int not null default 0;
-- The email the Stripe customer is created with, kept so a retry sends Stripe identical parameters
alter table public.subscriptions add column if not exists customer_email text;

-- Each checkout or plan change, saved before Stripe is called. request_key comes from the page's form, so
-- submitting the same form again returns the first result instead of charging again.
create table if not exists public.billing_operations (
  id          uuid primary key,        -- also the Stripe idempotency key
  user_id     uuid not null references auth.users (id) on delete cascade,
  request_key uuid not null,
  price       text not null,
  kind        text not null check (kind in ('checkout', 'change')),
  params      jsonb not null,          -- sent to Stripe unchanged on every retry
  subscription_id text,                -- the subscription a 'change' updates
  session_id  text unique,             -- the Checkout Session a 'checkout' created
  done        boolean not null default false, -- a 'change' Stripe has accepted
  created_at  timestamptz not null default now(),
  unique (user_id, request_key, price)
);
alter table public.billing_operations enable row level security; -- no policies: server only

create table if not exists public.stripe_events (
  id           text primary key,
  processed_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security; -- no policies: server only

-- Saves the subscription and marks the event processed in one transaction. Raises if the row changed since
-- p_version was read, which also undoes the event mark; the caller then re-reads Stripe and tries again.
create or replace function public.apply_subscription(
  p_event_id text, p_version int, p_user_id uuid, p_customer text,
  p_subscription text, p_status text, p_plan text, p_interval text
) returns void language plpgsql set search_path = '' as $$
begin
  insert into public.stripe_events (id) values (p_event_id) on conflict do nothing;
  if not found then return; end if;

  insert into public.subscriptions as s
    (user_id, stripe_customer_id, stripe_subscription_id, status, plan, billing_interval, version)
  values (p_user_id, p_customer, p_subscription, p_status, p_plan, p_interval, 1)
  on conflict (user_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    status = excluded.status,
    plan = excluded.plan,
    billing_interval = excluded.billing_interval,
    version = s.version + 1,
    updated_at = now()
  where s.version = p_version and (s.stripe_customer_id is null or s.stripe_customer_id = p_customer);
  if not found then raise exception 'subscription row changed'; end if;
end $$;
revoke execute on function public.apply_subscription from public, anon, authenticated;
grant execute on function public.apply_subscription to service_role;
