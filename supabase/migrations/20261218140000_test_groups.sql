-- FiBuFlow test groups (repo only)
-- Simple cohorts: admin creates → assigns org members → activates Ultra for 3 months.
-- Grant source = test_group (not Stripe). Flow lifetime rows stay independent.
-- Ultra expiry = ends_at; Stripe cancel only revokes source=stripe.
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file. Not a full school LMS.

-- ---------------------------------------------------------------------------
-- test_groups — org-scoped cohorts
-- ---------------------------------------------------------------------------
create table public.test_groups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  notes text,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- null until activate_test_group; then Ultra window is [activated_at, ultra_ends_at)
  activated_at timestamptz,
  ultra_ends_at timestamptz,
  constraint test_groups_name_nonempty check (length(trim(name)) > 0),
  constraint test_groups_ultra_window check (
    (activated_at is null and ultra_ends_at is null)
    or (
      activated_at is not null
      and ultra_ends_at is not null
      and ultra_ends_at > activated_at
    )
  )
);

create index test_groups_org_idx
  on public.test_groups (organization_id);

create index test_groups_org_active_idx
  on public.test_groups (organization_id, activated_at)
  where activated_at is not null;

comment on table public.test_groups is
  'Simple test cohorts (not LMS). Activation grants Ultra via user_entitlements source=test_group.';
comment on column public.test_groups.ultra_ends_at is
  'Activation + 3 months. Matching entitlement rows share this ends_at.';

-- One active test_group Ultra row per user + cohort (revoked rows may remain).
create unique index user_entitlements_active_test_group_uidx
  on public.user_entitlements (user_id, source_ref)
  where source = 'test_group'
    and source_ref is not null
    and revoked_at is null;

-- ---------------------------------------------------------------------------
-- test_group_members — assigned users
-- ---------------------------------------------------------------------------
create table public.test_group_members (
  test_group_id uuid not null references public.test_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid not null references auth.users (id) on delete restrict,
  assigned_at timestamptz not null default now(),
  primary key (test_group_id, user_id)
);

create index test_group_members_user_idx
  on public.test_group_members (user_id);

comment on table public.test_group_members is
  'Users assigned to a test cohort. Must be organization_members of the group org.';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.test_group_ultra_duration()
returns interval
language sql
immutable
as $$
  select interval '3 months';
$$;

create or replace function public.can_manage_test_groups(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_org_role(
    p_organization_id,
    array['owner', 'teacher']::text[]
  );
$$;

revoke all on function public.test_group_ultra_duration() from public;
revoke all on function public.test_group_ultra_duration() from anon;
revoke all on function public.can_manage_test_groups(uuid) from public;
revoke all on function public.can_manage_test_groups(uuid) from anon;
grant execute on function public.test_group_ultra_duration() to authenticated;
grant execute on function public.can_manage_test_groups(uuid) to authenticated;

-- Insert / refresh Ultra grant for one member (source=test_group only).
create or replace function public._grant_test_group_ultra(
  p_user_id uuid,
  p_organization_id uuid,
  p_test_group_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source_ref text := p_test_group_id::text;
  v_revoked_id uuid;
begin
  -- Idempotent: refresh ends_at on existing active test_group grant for this cohort.
  update public.user_entitlements e
  set
    ends_at = p_ends_at,
    starts_at = least(e.starts_at, p_starts_at),
    organization_id = p_organization_id,
    updated_at = now(),
    metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object(
      'test_group_id', p_test_group_id,
      'grant_kind', 'test_group_ultra'
    )
  where e.user_id = p_user_id
    and e.source = 'test_group'
    and e.source_ref = v_source_ref
    and e.plan_id = 'ultra'
    and e.revoked_at is null;

  if found then
    return;
  end if;

  -- Re-assign after unassign: revive the latest revoked test_group Ultra row.
  -- Never touches source <> 'test_group' or other users.
  select e.id
  into v_revoked_id
  from public.user_entitlements e
  where e.user_id = p_user_id
    and e.source = 'test_group'
    and e.source_ref = v_source_ref
    and e.plan_id = 'ultra'
    and e.revoked_at is not null
  order by e.revoked_at desc, e.updated_at desc
  limit 1
  for update;

  if v_revoked_id is not null then
    update public.user_entitlements e
    set
      revoked_at = null,
      starts_at = p_starts_at,
      ends_at = p_ends_at,
      organization_id = p_organization_id,
      updated_at = now(),
      metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object(
        'test_group_id', p_test_group_id,
        'grant_kind', 'test_group_ultra'
      )
    where e.id = v_revoked_id
      and e.user_id = p_user_id
      and e.source = 'test_group';
    return;
  end if;

  insert into public.user_entitlements (
    user_id,
    organization_id,
    plan_id,
    source,
    source_ref,
    starts_at,
    ends_at,
    metadata
  ) values (
    p_user_id,
    p_organization_id,
    'ultra',
    'test_group',
    v_source_ref,
    p_starts_at,
    p_ends_at,
    jsonb_build_object(
      'test_group_id', p_test_group_id,
      'grant_kind', 'test_group_ultra'
    )
  );
end;
$$;

revoke all on function public._grant_test_group_ultra(uuid, uuid, uuid, timestamptz, timestamptz) from public;
revoke all on function public._grant_test_group_ultra(uuid, uuid, uuid, timestamptz, timestamptz) from anon;
-- Internal helper — no execute for authenticated/anon.

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create or replace function public.create_test_group(
  p_organization_id uuid,
  p_name text,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_name text := nullif(trim(p_name), '');
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_organization_id is null or v_name is null then
    raise exception 'invalid_args';
  end if;
  if not public.can_manage_test_groups(p_organization_id) then
    raise exception 'forbidden: owner or teacher required';
  end if;

  insert into public.test_groups (
    organization_id, name, notes, created_by
  ) values (
    p_organization_id, v_name, nullif(trim(coalesce(p_notes, '')), ''), v_uid
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.assign_test_group_member(
  p_test_group_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_activated timestamptz;
  v_ends timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_test_group_id is null or p_user_id is null then
    raise exception 'invalid_args';
  end if;

  select g.organization_id, g.activated_at, g.ultra_ends_at
  into v_org, v_activated, v_ends
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_org is null then
    raise exception 'not_found';
  end if;
  if not public.can_manage_test_groups(v_org) then
    raise exception 'forbidden: owner or teacher required';
  end if;
  if not exists (
    select 1
    from public.organization_members m
    where m.organization_id = v_org
      and m.user_id = p_user_id
  ) then
    raise exception 'user_not_org_member';
  end if;

  insert into public.test_group_members (
    test_group_id, user_id, assigned_by
  ) values (
    p_test_group_id, p_user_id, v_uid
  )
  on conflict (test_group_id, user_id) do nothing;

  -- Late assign after activation: grant remaining Ultra window (still not Stripe).
  if v_activated is not null and v_ends is not null and v_ends > now() then
    perform public._grant_test_group_ultra(
      p_user_id, v_org, p_test_group_id, v_activated, v_ends
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'test_group_id', p_test_group_id,
    'user_id', p_user_id,
    'ultra_granted', (v_activated is not null and v_ends is not null and v_ends > now())
  );
end;
$$;

create or replace function public.unassign_test_group_member(
  p_test_group_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_activated timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_test_group_id is null or p_user_id is null then
    raise exception 'invalid_args';
  end if;

  select g.organization_id, g.activated_at
  into v_org, v_activated
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_org is null then
    raise exception 'not_found';
  end if;
  if not public.can_manage_test_groups(v_org) then
    raise exception 'forbidden: owner or teacher required';
  end if;

  delete from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id;

  -- If already activated, revoke only this cohort's test_group Ultra — never Stripe/Flow.
  if v_activated is not null then
    update public.user_entitlements e
    set
      revoked_at = now(),
      updated_at = now()
    where e.user_id = p_user_id
      and e.source = 'test_group'
      and e.source_ref = p_test_group_id::text
      and e.plan_id = 'ultra'
      and e.revoked_at is null;
  end if;

  return jsonb_build_object(
    'ok', true,
    'test_group_id', p_test_group_id,
    'user_id', p_user_id
  );
end;
$$;

create or replace function public.activate_test_group(p_test_group_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_activated timestamptz;
  v_ends timestamptz;
  v_member record;
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_test_group_id is null then
    raise exception 'invalid_args';
  end if;

  select g.organization_id, g.activated_at
  into v_org, v_activated
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_org is null then
    raise exception 'not_found';
  end if;
  if not public.can_manage_test_groups(v_org) then
    raise exception 'forbidden: owner or teacher required';
  end if;
  if v_activated is not null then
    raise exception 'already_activated';
  end if;

  if not exists (
    select 1 from public.test_group_members m where m.test_group_id = p_test_group_id
  ) then
    raise exception 'no_members';
  end if;

  v_activated := now();
  v_ends := v_activated + public.test_group_ultra_duration();

  update public.test_groups g
  set
    activated_at = v_activated,
    ultra_ends_at = v_ends,
    updated_at = now()
  where g.id = p_test_group_id;

  for v_member in
    select m.user_id
    from public.test_group_members m
    where m.test_group_id = p_test_group_id
  loop
    perform public._grant_test_group_ultra(
      v_member.user_id, v_org, p_test_group_id, v_activated, v_ends
    );
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'test_group_id', p_test_group_id,
    'activated_at', v_activated,
    'ultra_ends_at', v_ends,
    'members_granted', v_count,
    'plan_id', 'ultra',
    'source', 'test_group'
  );
end;
$$;

-- Admin roster: org members with display_name (owner/teacher only).
create or replace function public.list_test_group_org_roster(p_organization_id uuid)
returns table (
  user_id uuid,
  role text,
  display_name text,
  email text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_organization_id is null then
    raise exception 'invalid_args';
  end if;
  if not public.can_manage_test_groups(p_organization_id) then
    raise exception 'forbidden: owner or teacher required';
  end if;

  return query
  select
    m.user_id,
    m.role,
    coalesce(p.display_name, split_part(u.email, '@', 1)) as display_name,
    u.email::text
  from public.organization_members m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.organization_id = p_organization_id
  order by m.role, coalesce(p.display_name, u.email);
end;
$$;

revoke all on function public.create_test_group(uuid, text, text) from public;
revoke all on function public.create_test_group(uuid, text, text) from anon;
revoke all on function public.assign_test_group_member(uuid, uuid) from public;
revoke all on function public.assign_test_group_member(uuid, uuid) from anon;
revoke all on function public.unassign_test_group_member(uuid, uuid) from public;
revoke all on function public.unassign_test_group_member(uuid, uuid) from anon;
revoke all on function public.activate_test_group(uuid) from public;
revoke all on function public.activate_test_group(uuid) from anon;
revoke all on function public.list_test_group_org_roster(uuid) from public;
revoke all on function public.list_test_group_org_roster(uuid) from anon;

grant execute on function public.create_test_group(uuid, text, text) to authenticated;
grant execute on function public.assign_test_group_member(uuid, uuid) to authenticated;
grant execute on function public.unassign_test_group_member(uuid, uuid) to authenticated;
grant execute on function public.activate_test_group(uuid) to authenticated;
grant execute on function public.list_test_group_org_roster(uuid) to authenticated;

comment on function public.create_test_group is
  'Owner/teacher: create a draft test cohort in an org.';
comment on function public.assign_test_group_member is
  'Owner/teacher: assign an org member; post-activation grants remaining Ultra window.';
comment on function public.unassign_test_group_member is
  'Owner/teacher: remove member; revokes only source=test_group Ultra for this cohort.';
comment on function public.activate_test_group is
  'Owner/teacher: start Ultra for 3 months from now for all members (not Stripe).';
comment on function public.list_test_group_org_roster is
  'Owner/teacher: list org members (display + email) for assignment UI.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.test_groups enable row level security;
alter table public.test_groups force row level security;
alter table public.test_group_members enable row level security;
alter table public.test_group_members force row level security;

-- Org members can read groups in their org; writes go through DEFINER RPCs.
create policy test_groups_select_member
  on public.test_groups for select to authenticated
  using (public.is_org_member(organization_id));

create policy test_group_members_select_member
  on public.test_group_members for select to authenticated
  using (
    exists (
      select 1
      from public.test_groups g
      where g.id = test_group_id
        and public.is_org_member(g.organization_id)
    )
  );

grant select on table public.test_groups to authenticated;
grant select on table public.test_group_members to authenticated;
-- No direct INSERT/UPDATE/DELETE for authenticated — RPCs only.
