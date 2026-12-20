-- FiBuFlow Stripe entitlements bridge (repo only, test mode)
-- Webhook Worker writes via service_role. Client never writes these tables.
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file.
--
-- One-shot apply order: 20261218120000_entitlements_v1.sql (A) THEN this file (B).
-- B grants service_role on user_entitlements created by A. RLS bypass does not
-- replace table-level GRANT.

-- ---------------------------------------------------------------------------
-- stripe_customers — one Stripe Customer per auth user (and vice versa)
-- ---------------------------------------------------------------------------
create table public.stripe_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.stripe_customers is
  'Maps Supabase auth.users to Stripe Customer ids (test mode). Written by Stripe webhook only.';

-- ---------------------------------------------------------------------------
-- stripe_webhook_events — Stripe event id unique; processed only after apply
-- ---------------------------------------------------------------------------
create table public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  -- processing: claimed, apply in flight. processed: apply finished (duplicate = no-op).
  -- failed: apply failed; Stripe retry may reclaim. Never treat processing/failed as done.
  status text not null default 'processing'
    check (status in ('processing', 'processed', 'failed')),
  processed_at timestamptz not null default now(),
  completed_at timestamptz,
  payload_summary jsonb not null default '{}'::jsonb
);

create index stripe_webhook_events_processed_at_idx
  on public.stripe_webhook_events (processed_at desc);

create index stripe_webhook_events_status_idx
  on public.stripe_webhook_events (status)
  where status <> 'processed';

comment on table public.stripe_webhook_events is
  'Stripe webhook idempotency — event_id unique. Duplicate processed deliveries are no-ops.';
comment on column public.stripe_webhook_events.status is
  'processing | processed | failed. Only processed short-circuits a redelivery.';

-- Defense in depth: one active Stripe grant per user + source_ref (webhook also checks).
-- Depends on user_entitlements from migration A.
create unique index user_entitlements_active_stripe_source_uidx
  on public.user_entitlements (user_id, source_ref)
  where source = 'stripe'
    and source_ref is not null
    and revoked_at is null;

-- ---------------------------------------------------------------------------
-- RLS — enable + FORCE. Clients: least privilege. service_role bypasses RLS
-- but still needs table GRANTs below.
-- ---------------------------------------------------------------------------
alter table public.stripe_customers enable row level security;
alter table public.stripe_customers force row level security;
alter table public.stripe_webhook_events enable row level security;
alter table public.stripe_webhook_events force row level security;

-- Authenticated users may read their own Stripe customer row (Portal UX).
create policy stripe_customers_select_own
  on public.stripe_customers for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants
-- service_role: SELECT/INSERT/UPDATE (webhook writes). No DELETE.
-- authenticated: SELECT own stripe_customers only (policy). No webhook_events.
-- anon: nothing.
-- ---------------------------------------------------------------------------
revoke all on table public.stripe_customers from public, anon, authenticated;
revoke all on table public.stripe_webhook_events from public, anon, authenticated;

grant select on table public.stripe_customers to authenticated;

grant select, insert, update on table public.user_entitlements to service_role;
grant select, insert, update on table public.stripe_customers to service_role;
grant select, insert, update on table public.stripe_webhook_events to service_role;

revoke all on table public.user_entitlements from anon;
revoke insert, update, delete on table public.user_entitlements from authenticated;
revoke delete on table public.user_entitlements from service_role;
revoke delete on table public.stripe_customers from service_role;
revoke delete on table public.stripe_webhook_events from service_role;
