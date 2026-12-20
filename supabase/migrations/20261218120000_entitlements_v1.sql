-- FiBuFlow entitlements v1 (repo only) — Migration A
-- Plans: free (default) | flow (lifetime) | ultra (time-bound / subscription later)
-- Sources: stripe | referral | test_group | manual
--
-- ONE-SHOT: this file is applied once via Supabase migration history.
-- It uses CREATE TABLE / CREATE FUNCTION without IF NOT EXISTS. Re-running
-- it on an already-migrated database is not supported and is not faked.
--
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file.
-- Create-only: does not ALTER or DROP existing app tables.

-- ---------------------------------------------------------------------------
-- user_entitlements — multiple grant sources; free has no row
-- ---------------------------------------------------------------------------
create table public.user_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- null = personal; set for org/school seat grants later
  organization_id uuid references public.organizations (id) on delete cascade,
  plan_id text not null check (plan_id in ('flow', 'ultra')),
  source text not null check (source in ('stripe', 'referral', 'test_group', 'manual')),
  source_ref text,
  starts_at timestamptz not null default now(),
  -- null ends_at = lifetime (Flow one-time); Ultra sets ends_at via Stripe later
  ends_at timestamptz,
  revoked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_entitlements_ends_after_starts
    check (ends_at is null or ends_at > starts_at)
);

-- get_effective_plan: caller's rows, non-revoked, by plan rank
create index user_entitlements_user_id_idx
  on public.user_entitlements (user_id);

create index user_entitlements_user_active_idx
  on public.user_entitlements (user_id, plan_id)
  where revoked_at is null;

create index user_entitlements_org_idx
  on public.user_entitlements (organization_id)
  where organization_id is not null;

comment on table public.user_entitlements is
  'Paid/granted plan rows. Absence = Free. Sources: stripe, referral, test_group, manual.';
comment on column public.user_entitlements.ends_at is
  'NULL = lifetime (Flow). Ultra subscriptions set an end (or renew via Stripe later).';
comment on column public.user_entitlements.source is
  'Grant origin — stripe webhook, referral reward, test_group cohort, or manual ops.';

-- ---------------------------------------------------------------------------
-- free_catalog_opens — Free: one opened task per Themenkategorie (theme id)
-- PK (user_id, organization_id, category_id) is the uniqueness for Free slots.
-- ---------------------------------------------------------------------------
create table public.free_catalog_opens (
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id text not null,
  task_id text not null,
  opened_at timestamptz not null default now(),
  primary key (user_id, organization_id, category_id),
  constraint free_catalog_opens_category_id_nonempty
    check (char_length(btrim(category_id)) > 0),
  constraint free_catalog_opens_task_id_nonempty
    check (char_length(btrim(task_id)) > 0)
);

create index free_catalog_opens_org_idx
  on public.free_catalog_opens (organization_id);

comment on table public.free_catalog_opens is
  'Free plan: at most one opened catalog task per category (theme) per user/org.';
comment on column public.free_catalog_opens.category_id is
  'Exercise theme id (e.g. grundlagen) — shared by Lernen and Üben.';

-- ---------------------------------------------------------------------------
-- Helpers — volatility audited:
--   plan_rank              IMMUTABLE  (pure mapping)
--   entitlement_is_active  STABLE     (reads now(); must not be IMMUTABLE)
--   get_effective_plan     STABLE     (reads tables + now())
--   claim_free_catalog_task VOLATILE  (writes)
-- SECURITY DEFINER only on functions that must bypass RLS / missing DML grants.
-- ---------------------------------------------------------------------------
create function public.plan_rank(p_plan text)
returns int
language sql
immutable
parallel safe
set search_path = public
as $$
  select case p_plan
    when 'ultra' then 3
    when 'flow' then 2
    when 'free' then 1
    else 0
  end;
$$;

-- STABLE: result depends on current time. now() is STABLE, not IMMUTABLE.
create function public.entitlement_is_active(
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_revoked_at timestamptz
)
returns boolean
language sql
stable
parallel safe
set search_path = public
as $$
  select
    p_revoked_at is null
    and p_starts_at <= now()
    and (p_ends_at is null or p_ends_at > now());
$$;

-- Highest active plan for auth.uid() only. Caller cannot pass a user id.
-- Org-scoped seats count only when p_organization_id is set AND caller is a member.
create function public.get_effective_plan(p_organization_id uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
  v_org uuid := p_organization_id;
begin
  if v_uid is null then
    raise exception 'get_effective_plan: not authenticated'
      using errcode = '42501';
  end if;

  if v_org is not null and not public.is_org_member(v_org) then
    v_org := null;
  end if;

  select e.plan_id
  into v_plan
  from public.user_entitlements e
  where e.user_id = v_uid
    and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
    and (
      e.organization_id is null
      or (v_org is not null and e.organization_id = v_org)
    )
  order by public.plan_rank(e.plan_id) desc, e.starts_at desc
  limit 1;

  return coalesce(v_plan, 'free');
end;
$$;

-- Atomically claim Free catalog slot for a category, or allow when Flow/Ultra.
-- Race: two concurrent first Free claims in the same category must not raise
-- a unique_violation. INSERT … ON CONFLICT DO NOTHING on the PK serializes
-- the winner; the loser re-reads and returns already_claimed or category_limit.
create function public.claim_free_catalog_task(
  p_organization_id uuid,
  p_category_id text,
  p_task_id text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
  v_existing_task text;
  v_inserted integer;
  v_category text;
  v_task text;
begin
  if v_uid is null then
    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'not_authenticated'
    );
  end if;

  v_category := nullif(btrim(p_category_id), '');
  v_task := nullif(btrim(p_task_id), '');

  if p_organization_id is null or v_category is null or v_task is null then
    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'invalid_args'
    );
  end if;

  if not public.is_org_member(p_organization_id) then
    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'not_org_member'
    );
  end if;

  v_plan := public.get_effective_plan(p_organization_id);

  if public.plan_rank(v_plan) >= public.plan_rank('flow') then
    return jsonb_build_object(
      'allowed', true,
      'plan_id', v_plan,
      'reason', 'full_catalog',
      'opened_task_id', null
    );
  end if;

  insert into public.free_catalog_opens (
    user_id, organization_id, category_id, task_id
  ) values (
    v_uid, p_organization_id, v_category, v_task
  )
  on conflict (user_id, organization_id, category_id) do nothing;

  get diagnostics v_inserted = row_count;

  select o.task_id
  into v_existing_task
  from public.free_catalog_opens o
  where o.user_id = v_uid
    and o.organization_id = p_organization_id
    and o.category_id = v_category;

  if v_existing_task is null then
    -- Should be unreachable after INSERT ON CONFLICT; fail closed.
    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'invalid_args'
    );
  end if;

  if v_existing_task = v_task then
    return jsonb_build_object(
      'allowed', true,
      'plan_id', 'free',
      'reason', case when v_inserted > 0 then 'claimed' else 'already_claimed' end,
      'opened_task_id', v_existing_task
    );
  end if;

  return jsonb_build_object(
    'allowed', false,
    'plan_id', 'free',
    'reason', 'category_limit',
    'opened_task_id', v_existing_task
  );
end;
$$;

revoke all on function public.plan_rank(text) from public, anon, authenticated;
revoke all on function public.entitlement_is_active(timestamptz, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.get_effective_plan(uuid) from public, anon, authenticated;
revoke all on function public.claim_free_catalog_task(uuid, text, text)
  from public, anon, authenticated;

-- Helpers stay owner-only (called from DEFINER functions). Clients get RPCs only.
grant execute on function public.get_effective_plan(uuid) to authenticated;
grant execute on function public.claim_free_catalog_task(uuid, text, text) to authenticated;

comment on function public.plan_rank is
  'IMMUTABLE plan order: ultra=3, flow=2, free=1, else 0. Owner-only helper.';
comment on function public.entitlement_is_active is
  'STABLE: grant is active at now() when not revoked, started, and not ended.';
comment on function public.get_effective_plan is
  'STABLE DEFINER. Returns free|flow|ultra for auth.uid() only; raises if unauthenticated.';
comment on function public.claim_free_catalog_task is
  'VOLATILE DEFINER. Free: one task per category via INSERT ON CONFLICT. Flow/Ultra: unrestricted.';

-- ---------------------------------------------------------------------------
-- RLS: enable + FORCE. SELECT own only. No client INSERT/UPDATE/DELETE.
-- Privilege predicates use (select auth.uid()) so the planner treats them as initplans.
-- ---------------------------------------------------------------------------
alter table public.user_entitlements enable row level security;
alter table public.user_entitlements force row level security;
alter table public.free_catalog_opens enable row level security;
alter table public.free_catalog_opens force row level security;

create policy user_entitlements_select_own
  on public.user_entitlements for select to authenticated
  using (user_id = (select auth.uid()));

create policy free_catalog_opens_select_own
  on public.free_catalog_opens for select to authenticated
  using (
    user_id = (select auth.uid())
    and public.is_org_member(organization_id)
  );

-- ---------------------------------------------------------------------------
-- Grants: authenticated SELECT only. anon has no table or function access.
-- Writes: table owner / service_role / future Stripe webhook — not the client.
-- ---------------------------------------------------------------------------
revoke all on table public.user_entitlements from public, anon, authenticated;
revoke all on table public.free_catalog_opens from public, anon, authenticated;
grant select on table public.user_entitlements to authenticated;
grant select on table public.free_catalog_opens to authenticated;
