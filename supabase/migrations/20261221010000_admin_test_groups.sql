-- FiBuFlow Paket 2: platform-admin test groups + direct email assignment.
-- Repo only. DO NOT apply to nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets. Idempotent.
--
-- Test groups are global platform cohorts (organization_id nullable).
-- Management is exclusively public.is_platform_admin() — never org owner/teacher
-- and never gated on Flow/Ultra. Ultra grants are personal (organization_id NULL)
-- so assigned users receive 3 months of Ultra regardless of org membership.

-- ---------------------------------------------------------------------------
-- Schema: global cohorts
-- ---------------------------------------------------------------------------
alter table public.test_groups
  alter column organization_id drop not null;

comment on table public.test_groups is
  'Platform test cohorts (not LMS). Managed by platform_admin. Activation grants personal Ultra via user_entitlements source=test_group.';
comment on column public.test_groups.organization_id is
  'Optional legacy org scope. New platform cohorts leave this NULL.';
comment on table public.test_group_members is
  'Users assigned to a platform test cohort by email/user_id. Org membership is not required.';

create index if not exists test_groups_created_at_idx
  on public.test_groups (created_at desc);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function public._require_platform_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '42501';
  end if;
  if not public.is_platform_admin() then
    raise exception 'forbidden: platform_admin required'
      using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

revoke all on function public._require_platform_admin() from public, anon, authenticated;

create or replace function public.can_manage_test_groups(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  -- Org argument retained for signature compatibility; access is platform_admin only.
  select public.is_platform_admin();
$$;

revoke all on function public.can_manage_test_groups(uuid) from public, anon, authenticated;
grant execute on function public.can_manage_test_groups(uuid) to authenticated;

-- Personal Ultra grant (organization_id NULL) so it applies regardless of org membership.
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
set search_path = public, pg_temp
as $$
declare
  v_source_ref text := p_test_group_id::text;
  v_revoked_id uuid;
begin
  -- p_organization_id is ignored: test-group Ultra is always a personal grant.
  perform p_organization_id;

  update public.user_entitlements e
  set
    ends_at = p_ends_at,
    starts_at = least(e.starts_at, p_starts_at),
    organization_id = null,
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
      organization_id = null,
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
    null,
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

revoke all on function public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Replace org-scoped create with a global platform-admin create.
-- Drop the legacy 3-arg overload so PostgREST cannot pick the wrong signature.
-- ---------------------------------------------------------------------------
drop function if exists public.create_test_group(uuid, text, text);

create or replace function public.create_test_group(
  p_name text,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid;
  v_id uuid;
  v_name text := nullif(trim(p_name), '');
begin
  v_uid := public._require_platform_admin();
  if v_name is null then
    raise exception 'invalid_args';
  end if;

  insert into public.test_groups (
    organization_id, name, notes, created_by
  ) values (
    null, v_name, nullif(trim(coalesce(p_notes, '')), ''), v_uid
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
set search_path = public, pg_temp
as $$
declare
  v_uid uuid;
  v_group_id uuid;
  v_org uuid;
  v_activated timestamptz;
  v_ends timestamptz;
begin
  v_uid := public._require_platform_admin();
  if p_test_group_id is null or p_user_id is null then
    raise exception 'invalid_args';
  end if;

  select g.id, g.organization_id, g.activated_at, g.ultra_ends_at
  into v_group_id, v_org, v_activated, v_ends
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_group_id is null then
    raise exception 'not_found';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'user_not_found';
  end if;

  insert into public.test_group_members (
    test_group_id, user_id, assigned_by
  ) values (
    p_test_group_id, p_user_id, v_uid
  )
  on conflict (test_group_id, user_id) do nothing;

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

create or replace function public.assign_test_group_member_by_email(
  p_test_group_id uuid,
  p_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
  v_result jsonb;
begin
  perform public._require_platform_admin();
  if p_test_group_id is null or v_email = '' or position('@' in v_email) = 0 then
    raise exception 'invalid_args';
  end if;

  select u.id
  into v_user_id
  from auth.users u
  where lower(trim(u.email)) = v_email
  order by u.id
  limit 1;

  if v_user_id is null then
    raise exception 'user_not_found';
  end if;

  v_result := public.assign_test_group_member(p_test_group_id, v_user_id);
  return v_result || jsonb_build_object('email', v_email);
end;
$$;

create or replace function public.unassign_test_group_member(
  p_test_group_id uuid,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_group_id uuid;
  v_activated timestamptz;
begin
  perform public._require_platform_admin();
  if p_test_group_id is null or p_user_id is null then
    raise exception 'invalid_args';
  end if;

  select g.id, g.activated_at
  into v_group_id, v_activated
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_group_id is null then
    raise exception 'not_found';
  end if;

  delete from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id;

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
set search_path = public, pg_temp
as $$
declare
  v_group_id uuid;
  v_org uuid;
  v_activated timestamptz;
  v_ends timestamptz;
  v_member record;
  v_count int := 0;
begin
  perform public._require_platform_admin();
  if p_test_group_id is null then
    raise exception 'invalid_args';
  end if;

  select g.id, g.organization_id, g.activated_at
  into v_group_id, v_org, v_activated
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_group_id is null then
    raise exception 'not_found';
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

-- Safe user directory for platform_admin only. Never exposes auth.users to others.
create or replace function public.search_platform_users(
  p_query text default '',
  p_limit integer default 50
)
returns table (
  user_id uuid,
  email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_query text := lower(trim(coalesce(p_query, '')));
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
begin
  perform public._require_platform_admin();

  return query
  select
    u.id as user_id,
    u.email::text as email,
    coalesce(
      nullif(to_jsonb(u)->>'created_at', '')::timestamptz,
      '-infinity'::timestamptz
    ) as created_at
  from auth.users u
  where u.email is not null
    and (
      v_query = ''
      or lower(u.email) like '%' || v_query || '%'
    )
  order by u.email
  limit v_limit;
end;
$$;

create or replace function public.list_admin_test_group_members(
  p_test_group_id uuid
)
returns table (
  user_id uuid,
  email text,
  assigned_by uuid,
  assigned_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public._require_platform_admin();
  if p_test_group_id is null then
    raise exception 'invalid_args';
  end if;
  if not exists (select 1 from public.test_groups g where g.id = p_test_group_id) then
    raise exception 'not_found';
  end if;

  return query
  select
    m.user_id,
    u.email::text,
    m.assigned_by,
    m.assigned_at
  from public.test_group_members m
  join auth.users u on u.id = m.user_id
  where m.test_group_id = p_test_group_id
  order by m.assigned_at, u.email;
end;
$$;

-- Legacy org roster leaked member emails to owner/teacher. Lock it to platform_admin
-- and keep the signature so old clients fail closed for non-admins.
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
set search_path = public, pg_temp
as $$
begin
  perform public._require_platform_admin();
  if p_organization_id is null then
    raise exception 'invalid_args';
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

-- ---------------------------------------------------------------------------
-- Privileges: fail closed. Admin RPCs check is_platform_admin() at the top.
-- ---------------------------------------------------------------------------
revoke all on function public.create_test_group(text, text) from public, anon, authenticated;
revoke all on function public.assign_test_group_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.assign_test_group_member_by_email(uuid, text) from public, anon, authenticated;
revoke all on function public.unassign_test_group_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.activate_test_group(uuid) from public, anon, authenticated;
revoke all on function public.search_platform_users(text, integer) from public, anon, authenticated;
revoke all on function public.list_admin_test_group_members(uuid) from public, anon, authenticated;
revoke all on function public.list_test_group_org_roster(uuid) from public, anon, authenticated;
revoke all on function public._require_platform_admin() from public, anon, authenticated;
revoke all on function public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone) from public, anon, authenticated;

grant execute on function public.create_test_group(text, text) to authenticated;
grant execute on function public.assign_test_group_member(uuid, uuid) to authenticated;
grant execute on function public.assign_test_group_member_by_email(uuid, text) to authenticated;
grant execute on function public.unassign_test_group_member(uuid, uuid) to authenticated;
grant execute on function public.activate_test_group(uuid) to authenticated;
grant execute on function public.search_platform_users(text, integer) to authenticated;
grant execute on function public.list_admin_test_group_members(uuid) to authenticated;
grant execute on function public.list_test_group_org_roster(uuid) to authenticated;

comment on function public.create_test_group(text, text) is
  'platform_admin: create a global draft test cohort.';
comment on function public.assign_test_group_member(uuid, uuid) is
  'platform_admin: assign any registered user; post-activation grants remaining personal Ultra.';
comment on function public.assign_test_group_member_by_email(uuid, text) is
  'platform_admin: assign a registered user by email (trim + case-insensitive).';
comment on function public.unassign_test_group_member(uuid, uuid) is
  'platform_admin: remove member; revokes only source=test_group Ultra for this cohort.';
comment on function public.activate_test_group(uuid) is
  'platform_admin: start personal Ultra for 3 months for all members (not Stripe).';
comment on function public.search_platform_users(text, integer) is
  'platform_admin: search auth.users; returns user_id, email, created_at only.';
comment on function public.list_admin_test_group_members(uuid) is
  'platform_admin: list cohort members with email.';

-- ---------------------------------------------------------------------------
-- RLS: org owners/teachers can no longer view or mutate platform test groups.
-- Users still read their own entitlements via existing user_entitlements policies.
-- ---------------------------------------------------------------------------
alter table public.test_groups enable row level security;
alter table public.test_groups force row level security;
alter table public.test_group_members enable row level security;
alter table public.test_group_members force row level security;

drop policy if exists test_groups_select_member on public.test_groups;
drop policy if exists test_groups_select_platform_admin on public.test_groups;
drop policy if exists test_group_members_select_member on public.test_group_members;
drop policy if exists test_group_members_select_platform_admin on public.test_group_members;
drop policy if exists test_group_members_select_self on public.test_group_members;

create policy test_groups_select_platform_admin
  on public.test_groups for select to authenticated
  using (public.is_platform_admin());

create policy test_group_members_select_platform_admin
  on public.test_group_members for select to authenticated
  using (public.is_platform_admin());

-- Members may see their own assignment row (no emails on this table).
create policy test_group_members_select_self
  on public.test_group_members for select to authenticated
  using (user_id = auth.uid());

grant select on table public.test_groups to authenticated;
grant select on table public.test_group_members to authenticated;
-- No direct INSERT/UPDATE/DELETE for authenticated — RPCs only.
