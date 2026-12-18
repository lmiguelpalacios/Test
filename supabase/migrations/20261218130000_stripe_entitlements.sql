-- FiBuFlow Stripe entitlements bridge (repo only, test mode)
-- Webhook Worker writes via service_role. Client never writes these tables.
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file.

-- ---------------------------------------------------------------------------
-- stripe_customers — one Stripe Customer per auth user
-- ---------------------------------------------------------------------------
create table public.stripe_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.stripe_customers is
  'Maps Supabase auth.users to Stripe Customer ids (test mode). Written by Stripe Worker only.';

-- ---------------------------------------------------------------------------
-- stripe_webhook_events — idempotency for Stripe event ids
-- ---------------------------------------------------------------------------
create table public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now(),
  payload_summary jsonb not null default '{}'::jsonb
);

create index stripe_webhook_events_processed_at_idx
  on public.stripe_webhook_events (processed_at desc);

comment on table public.stripe_webhook_events is
  'Stripe webhook idempotency — insert event_id once; duplicates are no-ops.';

-- ---------------------------------------------------------------------------
-- RLS — no client access; service_role bypasses RLS
-- ---------------------------------------------------------------------------
alter table public.stripe_customers enable row level security;
alter table public.stripe_customers force row level security;
alter table public.stripe_webhook_events enable row level security;
alter table public.stripe_webhook_events force row level security;

-- Authenticated users may read their own Stripe customer row (Portal UX).
create policy stripe_customers_select_own
  on public.stripe_customers for select to authenticated
  using (user_id = auth.uid());

grant select on table public.stripe_customers to authenticated;
-- No grants on stripe_webhook_events to anon/authenticated (service_role only).
