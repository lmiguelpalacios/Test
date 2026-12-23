-- FiBuFlow: individual Ultra unlock + per-member Ultra choice on test groups.
-- Repo only. DO NOT apply to nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets. Additive and idempotent.
--
-- Individual grants use source='admin_grant' (personal, organization_id NULL),
-- distinct from test_group and stripe. Existing test-group members are
-- backfilled grant_ultra=true so today's access is unchanged. New members
-- default grant_ultra=false; Ultra is granted only after an explicit choice.
-- Old assign overloads are dropped so a stale client cannot grant Ultra.

-- ---------------------------------------------------------------------------
-- Entitlement source: admin_grant
-- ---------------------------------------------------------------------------
do $$
declare
  v_con text;
begin
  for v_con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'user_entitlements'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%source%'
      and pg_get_constraintdef(c.oid) ilike '%test_group%'
  loop
    execute format('alter table public.user_entitlements drop constraint if exists %I', v_con);
  end loop;
end;
$$;

alter table public.user_entitlements
  drop constraint if exists user_entitlements_source_check;

alter table public.user_entitlements
  add constraint user_entitlements_source_check
  check (source in ('stripe', 'referral', 'test_group', 'manual', 'admin_grant'));

comment on column public.user_entitlements.source is
  'Grant origin — stripe webhook, referral reward, test_group cohort, admin_grant individual Ultra, or manual ops.';

-- One active individual Ultra row per user (revoked/expired-revoked rows may remain).
create unique index if not exists user_entitlements_active_admin_grant_uidx
  on public.user_entitlements (user_id)
  where source = 'admin_grant'
    and plan_id = 'ultra'
    and revoked_at is null;

-- ---------------------------------------------------------------------------
-- Per-member Ultra intent. Existing members keep today's access.
-- ---------------------------------------------------------------------------
alter table public.test_group_members
  add column if not exists grant_ultra boolean;

update public.test_group_members
set grant_ultra = true
where grant_ultra is null;

alter table public.test_group_members
  alter column grant_ultra set default false;

alter table public.test_group_members
  alter column grant_ultra set not null;

comment on column public.test_group_members.grant_ultra is
  'Admin intent: this member should receive this cohort''s personal Ultra. Existing rows backfilled true; new members default false until an explicit choice.';

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------
create or replace function public._admin_ultra_lock(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
end;
$$;

revoke all on function public._admin_ultra_lock(uuid) from public, anon, authenticated;

create or replace function public._grant_admin_ultra(
  p_user_id uuid,
  p_granted_by uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_starts timestamptz := now();
  v_ends timestamptz := now() + public.test_group_ultra_duration();
  v_row public.user_entitlements%rowtype;
begin
  perform public._admin_ultra_lock(p_user_id);

  select e.*
  into v_row
  from public.user_entitlements e
  where e.user_id = p_user_id
    and e.source = 'admin_grant'
    and e.plan_id = 'ultra'
    and e.revoked_at is null
  order by e.starts_at desc
  limit 1
  for update;

  if found then
    if public.entitlement_is_active(v_row.starts_at, v_row.ends_at, v_row.revoked_at) then
      -- Active grant: idempotent. Do not extend and do not insert a duplicate.
      return jsonb_build_object(
        'ok', true,
        'user_id', p_user_id,
        'already_active', true,
        'starts_at', v_row.starts_at,
        'ends_at', v_row.ends_at,
        'source', 'admin_grant'
      );
    end if;

    -- Expired but not revoked: re-grant with a full new duration on the same row.
    update public.user_entitlements e
    set
      starts_at = v_starts,
      ends_at = v_ends,
      organization_id = null,
      updated_at = now(),
      metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object(
        'grant_kind', 'admin_ultra',
        'granted_by', p_granted_by
      )
    where e.id = v_row.id
      and e.user_id = p_user_id
      and e.source = 'admin_grant';

    return jsonb_build_object(
      'ok', true,
      'user_id', p_user_id,
      'already_active', false,
      'starts_at', v_starts,
      'ends_at', v_ends,
      'source', 'admin_grant'
    );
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
    'admin_grant',
    p_user_id::text,
    v_starts,
    v_ends,
    jsonb_build_object(
      'grant_kind', 'admin_ultra',
      'granted_by', p_granted_by
    )
  );

  return jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'already_active', false,
    'starts_at', v_starts,
    'ends_at', v_ends,
    'source', 'admin_grant'
  );
end;
$$;

revoke all on function public._grant_admin_ultra(uuid, uuid) from public, anon, authenticated;

create or replace function public._revoke_admin_ultra(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count int := 0;
begin
  perform public._admin_ultra_lock(p_user_id);

  update public.user_entitlements e
  set
    revoked_at = now(),
    updated_at = now()
  where e.user_id = p_user_id
    and e.source = 'admin_grant'
    and e.plan_id = 'ultra'
    and e.revoked_at is null;

  get diagnostics v_count = row_count;

  return jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'revoked', v_count > 0,
    'source', 'admin_grant'
  );
end;
$$;

revoke all on function public._revoke_admin_ultra(uuid) from public, anon, authenticated;

create or replace function public._revoke_test_group_ultra(
  p_user_id uuid,
  p_test_group_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.user_entitlements e
  set
    revoked_at = now(),
    updated_at = now()
  where e.user_id = p_user_id
    and e.source = 'test_group'
    and e.source_ref = p_test_group_id::text
    and e.plan_id = 'ultra'
    and e.revoked_at is null;
end;
$$;

revoke all on function public._revoke_test_group_ultra(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Individual Ultra RPCs (platform_admin only)
-- ---------------------------------------------------------------------------
create or replace function public.grant_admin_ultra(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid;
  v_result jsonb;
begin
  v_uid := public._require_platform_admin();
  if p_user_id is null then
    raise exception 'invalid_args';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'user_not_found';
  end if;

  v_result := public._grant_admin_ultra(p_user_id, v_uid);
  return v_result;
end;
$$;

create or replace function public.grant_admin_ultra_by_email(p_email text)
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
  if v_email = '' or position('@' in v_email) = 0 then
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

  v_result := public.grant_admin_ultra(v_user_id);
  return v_result || jsonb_build_object('email', v_email);
end;
$$;

create or replace function public.revoke_admin_ultra(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public._require_platform_admin();
  if p_user_id is null then
    raise exception 'invalid_args';
  end if;
  return public._revoke_admin_ultra(p_user_id);
end;
$$;

create or replace function public.list_admin_ultra_grants()
returns table (
  user_id uuid,
  email text,
  starts_at timestamptz,
  ends_at timestamptz,
  revoked_at timestamptz,
  status text,
  granted_by uuid
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public._require_platform_admin();

  return query
  select
    latest.user_id,
    u.email::text,
    latest.starts_at,
    latest.ends_at,
    latest.revoked_at,
    case
      when latest.revoked_at is not null then 'revoked'
      when public.entitlement_is_active(latest.starts_at, latest.ends_at, latest.revoked_at)
        then 'active'
      else 'expired'
    end as status,
    case
      when latest.metadata->>'granted_by' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (latest.metadata->>'granted_by')::uuid
      else null
    end as granted_by
  from (
    select distinct on (e.user_id)
      e.user_id,
      e.starts_at,
      e.ends_at,
      e.revoked_at,
      e.metadata
    from public.user_entitlements e
    where e.source = 'admin_grant'
      and e.plan_id = 'ultra'
    order by e.user_id, (e.revoked_at is null) desc, e.created_at desc
  ) latest
  join auth.users u on u.id = latest.user_id
  order by u.email;
end;
$$;

-- ---------------------------------------------------------------------------
-- Group RPCs: require explicit Ultra choice. Drop old overloads.
-- ---------------------------------------------------------------------------
drop function if exists public.assign_test_group_member(uuid, uuid);
drop function if exists public.assign_test_group_member_by_email(uuid, text);
drop function if exists public.list_admin_test_group_members(uuid);

create or replace function public.assign_test_group_member(
  p_test_group_id uuid,
  p_user_id uuid,
  p_grant_ultra boolean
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
  v_existing boolean;
  v_grant_ultra boolean;
  v_inserted boolean := false;
begin
  v_uid := public._require_platform_admin();
  if p_test_group_id is null or p_user_id is null or p_grant_ultra is null then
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

  select m.grant_ultra
  into v_existing
  from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id
  for update;

  if found then
    -- Re-adding an existing member must not silently change their Ultra choice.
    v_grant_ultra := v_existing;
  else
    insert into public.test_group_members (
      test_group_id, user_id, assigned_by, grant_ultra
    ) values (
      p_test_group_id, p_user_id, v_uid, p_grant_ultra
    );
    v_grant_ultra := p_grant_ultra;
    v_inserted := true;
  end if;

  if v_inserted
     and v_grant_ultra
     and v_activated is not null
     and v_ends is not null
     and v_ends > now() then
    perform public._grant_test_group_ultra(
      p_user_id, v_org, p_test_group_id, v_activated, v_ends
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'test_group_id', p_test_group_id,
    'user_id', p_user_id,
    'grant_ultra', v_grant_ultra,
    'already_member', not v_inserted,
    'ultra_granted', (
      v_inserted
      and v_grant_ultra
      and v_activated is not null
      and v_ends is not null
      and v_ends > now()
    )
  );
end;
$$;

create or replace function public.assign_test_group_member_by_email(
  p_test_group_id uuid,
  p_email text,
  p_grant_ultra boolean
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
  if p_test_group_id is null
     or v_email = ''
     or position('@' in v_email) = 0
     or p_grant_ultra is null then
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

  v_result := public.assign_test_group_member(
    p_test_group_id, v_user_id, p_grant_ultra
  );
  return v_result || jsonb_build_object('email', v_email);
end;
$$;

create or replace function public.set_test_group_member_ultra(
  p_test_group_id uuid,
  p_user_id uuid,
  p_grant_ultra boolean
)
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
  v_member uuid;
begin
  perform public._require_platform_admin();
  if p_test_group_id is null or p_user_id is null or p_grant_ultra is null then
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

  select m.user_id
  into v_member
  from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id
  for update;

  if v_member is null then
    raise exception 'not_found';
  end if;

  update public.test_group_members m
  set grant_ultra = p_grant_ultra
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id;

  if v_activated is not null and v_ends is not null and v_ends > now() then
    if p_grant_ultra then
      perform public._grant_test_group_ultra(
        p_user_id, v_org, p_test_group_id, v_activated, v_ends
      );
    else
      perform public._revoke_test_group_ultra(p_user_id, p_test_group_id);
    end if;
  elsif p_grant_ultra is not true then
    -- Draft or expired: keep entitlement writes scoped to this cohort only.
    perform public._revoke_test_group_ultra(p_user_id, p_test_group_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'test_group_id', p_test_group_id,
    'user_id', p_user_id,
    'grant_ultra', p_grant_ultra,
    'ultra_granted', (
      p_grant_ultra
      and v_activated is not null
      and v_ends is not null
      and v_ends > now()
    )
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
set search_path = public, pg_temp
as $$
declare
  v_group_id uuid;
begin
  perform public._require_platform_admin();
  if p_test_group_id is null or p_user_id is null then
    raise exception 'invalid_args';
  end if;

  select g.id
  into v_group_id
  from public.test_groups g
  where g.id = p_test_group_id
  for update;

  if v_group_id is null then
    raise exception 'not_found';
  end if;

  delete from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.user_id = p_user_id;

  -- Revoke only this cohort's test_group Ultra, even if the group is still draft.
  perform public._revoke_test_group_ultra(p_user_id, p_test_group_id);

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
  v_ultra_members int := 0;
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

  select count(*)
  into v_ultra_members
  from public.test_group_members m
  where m.test_group_id = p_test_group_id
    and m.grant_ultra is true;

  if v_ultra_members = 0 then
    raise exception 'no_ultra_members';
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
      and m.grant_ultra is true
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

create or replace function public.list_admin_test_group_members(
  p_test_group_id uuid
)
returns table (
  user_id uuid,
  email text,
  assigned_by uuid,
  assigned_at timestamptz,
  grant_ultra boolean,
  ultra_active boolean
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
    m.assigned_at,
    m.grant_ultra,
    exists (
      select 1
      from public.user_entitlements e
      where e.user_id = m.user_id
        and e.source = 'test_group'
        and e.source_ref = p_test_group_id::text
        and e.plan_id = 'ultra'
        and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
    ) as ultra_active
  from public.test_group_members m
  join auth.users u on u.id = m.user_id
  where m.test_group_id = p_test_group_id
  order by m.assigned_at, u.email;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: fail closed. New/changed RPCs granted only to authenticated.
-- ---------------------------------------------------------------------------
revoke all on function public.grant_admin_ultra(uuid) from public, anon, authenticated;
revoke all on function public.grant_admin_ultra_by_email(text) from public, anon, authenticated;
revoke all on function public.revoke_admin_ultra(uuid) from public, anon, authenticated;
revoke all on function public.list_admin_ultra_grants() from public, anon, authenticated;
revoke all on function public.assign_test_group_member(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.assign_test_group_member_by_email(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.set_test_group_member_ultra(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.unassign_test_group_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.activate_test_group(uuid) from public, anon, authenticated;
revoke all on function public.list_admin_test_group_members(uuid) from public, anon, authenticated;
revoke all on function public._admin_ultra_lock(uuid) from public, anon, authenticated;
revoke all on function public._grant_admin_ultra(uuid, uuid) from public, anon, authenticated;
revoke all on function public._revoke_admin_ultra(uuid) from public, anon, authenticated;
revoke all on function public._revoke_test_group_ultra(uuid, uuid) from public, anon, authenticated;

grant execute on function public.grant_admin_ultra(uuid) to authenticated;
grant execute on function public.grant_admin_ultra_by_email(text) to authenticated;
grant execute on function public.revoke_admin_ultra(uuid) to authenticated;
grant execute on function public.list_admin_ultra_grants() to authenticated;
grant execute on function public.assign_test_group_member(uuid, uuid, boolean) to authenticated;
grant execute on function public.assign_test_group_member_by_email(uuid, text, boolean) to authenticated;
grant execute on function public.set_test_group_member_ultra(uuid, uuid, boolean) to authenticated;
grant execute on function public.unassign_test_group_member(uuid, uuid) to authenticated;
grant execute on function public.activate_test_group(uuid) to authenticated;
grant execute on function public.list_admin_test_group_members(uuid) to authenticated;

comment on function public.grant_admin_ultra(uuid) is
  'platform_admin: grant personal Ultra for 3 months via source=admin_grant. Active re-grant is idempotent.';
comment on function public.grant_admin_ultra_by_email(text) is
  'platform_admin: grant individual Ultra by registered email (trim + case-insensitive).';
comment on function public.revoke_admin_ultra(uuid) is
  'platform_admin: revoke only source=admin_grant Ultra for this user.';
comment on function public.list_admin_ultra_grants() is
  'platform_admin: list individual Ultra grants with email, window, and status.';
comment on function public.assign_test_group_member(uuid, uuid, boolean) is
  'platform_admin: assign a member with an explicit Ultra choice. Re-add keeps the existing choice.';
comment on function public.assign_test_group_member_by_email(uuid, text, boolean) is
  'platform_admin: assign by email with an explicit Ultra choice.';
comment on function public.set_test_group_member_ultra(uuid, uuid, boolean) is
  'platform_admin: toggle per-member Ultra intent; active groups grant or revoke only this cohort.';
comment on function public.activate_test_group(uuid) is
  'platform_admin: start personal Ultra for 3 months for members flagged grant_ultra (not Stripe).';
comment on function public.list_admin_test_group_members(uuid) is
  'platform_admin: list cohort members with email and Ultra choice/status.';
comment on function public.unassign_test_group_member(uuid, uuid) is
  'platform_admin: remove member; revokes only source=test_group Ultra for this cohort.';

-- Members table remains SELECT-only for authenticated. Writes go through RPCs.
grant select on table public.test_group_members to authenticated;
