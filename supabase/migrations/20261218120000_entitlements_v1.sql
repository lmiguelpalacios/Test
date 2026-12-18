-- FiBuFlow entitlements v1 (repo only)
-- Plans: free (default) | flow (lifetime) | ultra (time-bound / subscription later)
-- Sources: stripe | referral | test_group | manual
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file.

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

create index user_entitlements_user_id_idx
  on public.user_entitlements (user_id);

create index user_entitlements_user_active_idx
  on public.user_entitlements (user_id)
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
-- ---------------------------------------------------------------------------
create table public.free_catalog_opens (
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id text not null,
  task_id text not null,
  opened_at timestamptz not null default now(),
  primary key (user_id, organization_id, category_id)
);

create index free_catalog_opens_org_idx
  on public.free_catalog_opens (organization_id);

comment on table public.free_catalog_opens is
  'Free plan: at most one opened catalog task per category (theme) per user/org.';
comment on column public.free_catalog_opens.category_id is
  'Exercise theme id (e.g. grundlagen) — shared by Lernen and Üben.';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.plan_rank(p_plan text)
returns int
language sql
immutable
as $$
  select case p_plan
    when 'ultra' then 3
    when 'flow' then 2
    when 'free' then 1
    else 0
  end;
$$;

create or replace function public.entitlement_is_active(
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_revoked_at timestamptz
)
returns boolean
language sql
immutable
as $$
  select
    p_revoked_at is null
    and p_starts_at <= now()
    and (p_ends_at is null or p_ends_at > now());
$$;

-- Highest active plan for the caller (personal + optional org seat).
create or replace function public.get_effective_plan(p_organization_id uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
begin
  if v_uid is null then
    return 'free';
  end if;

  select e.plan_id
  into v_plan
  from public.user_entitlements e
  where e.user_id = v_uid
    and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
    and (
      e.organization_id is null
      or (p_organization_id is not null and e.organization_id = p_organization_id)
    )
  order by public.plan_rank(e.plan_id) desc, e.starts_at desc
  limit 1;

  return coalesce(v_plan, 'free');
end;
$$;

-- Atomically claim Free catalog slot for a category, or allow when Flow/Ultra.
create or replace function public.claim_free_catalog_task(
  p_organization_id uuid,
  p_category_id text,
  p_task_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan text;
  v_existing_task text;
begin
  if v_uid is null then
    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'not_authenticated'
    );
  end if;

  if p_organization_id is null
     or nullif(trim(p_category_id), '') is null
     or nullif(trim(p_task_id), '') is null then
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

  select o.task_id
  into v_existing_task
  from public.free_catalog_opens o
  where o.user_id = v_uid
    and o.organization_id = p_organization_id
    and o.category_id = p_category_id
  for update;

  if v_existing_task is not null then
    if v_existing_task = p_task_id then
      return jsonb_build_object(
        'allowed', true,
        'plan_id', 'free',
        'reason', 'already_claimed',
        'opened_task_id', v_existing_task
      );
    end if;

    return jsonb_build_object(
      'allowed', false,
      'plan_id', 'free',
      'reason', 'category_limit',
      'opened_task_id', v_existing_task
    );
  end if;

  insert into public.free_catalog_opens (
    user_id, organization_id, category_id, task_id
  ) values (
    v_uid, p_organization_id, p_category_id, p_task_id
  );

  return jsonb_build_object(
    'allowed', true,
    'plan_id', 'free',
    'reason', 'claimed',
    'opened_task_id', p_task_id
  );
end;
$$;

revoke all on function public.plan_rank(text) from public;
revoke all on function public.entitlement_is_active(timestamptz, timestamptz, timestamptz) from public;
revoke all on function public.get_effective_plan(uuid) from public;
revoke all on function public.claim_free_catalog_task(uuid, text, text) from public;

revoke all on function public.plan_rank(text) from anon;
revoke all on function public.entitlement_is_active(timestamptz, timestamptz, timestamptz) from anon;
revoke all on function public.get_effective_plan(uuid) from anon;
revoke all on function public.claim_free_catalog_task(uuid, text, text) from anon;

grant execute on function public.plan_rank(text) to authenticated;
grant execute on function public.entitlement_is_active(timestamptz, timestamptz, timestamptz) to authenticated;
grant execute on function public.get_effective_plan(uuid) to authenticated;
grant execute on function public.claim_free_catalog_task(uuid, text, text) to authenticated;

comment on function public.get_effective_plan is
  'Returns free|flow|ultra for auth.uid(); highest active personal or org-scoped grant.';
comment on function public.claim_free_catalog_task is
  'Free: claim one task per category. Flow/Ultra: always allowed without claim.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.user_entitlements enable row level security;
alter table public.user_entitlements force row level security;
alter table public.free_catalog_opens enable row level security;
alter table public.free_catalog_opens force row level security;

-- Users read their own grants. Writes: service role / future Stripe webhook only.
create policy user_entitlements_select_own
  on public.user_entitlements for select to authenticated
  using (user_id = auth.uid());

-- Own opens readable; mutations only via claim_free_catalog_task (DEFINER).
create policy free_catalog_opens_select_own
  on public.free_catalog_opens for select to authenticated
  using (
    user_id = auth.uid()
    and public.is_org_member(organization_id)
  );

-- ---------------------------------------------------------------------------
-- Grants (least privilege; no client INSERT/UPDATE/DELETE on entitlements)
-- ---------------------------------------------------------------------------
grant select on table public.user_entitlements to authenticated;
grant select on table public.free_catalog_opens to authenticated;
