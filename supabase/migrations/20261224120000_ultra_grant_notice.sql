-- FiBuFlow: Ultra grant notice + one-mail-per-unlock claim.
-- Repo only. DO NOT apply to nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets. Additive and idempotent.
--
-- Scope: user_entitlements with source in (test_group, admin_grant) only.
-- Does not change PR #52 RPC signatures. Old clients keep working: new table
-- and RPCs are unused until the new client ships.
--
-- Existing grants at apply time are marked skipped_legacy so a later mail
-- call cannot send retrospective mail. Those rows stay notice-unseen so the
-- in-app notice may still appear once.

-- ---------------------------------------------------------------------------
-- Notice + mail state, keyed by entitlement row + starts_at (a re-grant
-- after expiry/revoke is a new unlock even when the same row is reused).
-- ---------------------------------------------------------------------------
create table if not exists public.ultra_grant_notices (
  entitlement_id uuid not null
    references public.user_entitlements (id) on delete cascade,
  grant_starts_at timestamptz not null,
  user_id uuid not null
    references auth.users (id) on delete cascade,
  notice_seen_at timestamptz,
  mail_status text not null default 'pending',
  mail_claimed_at timestamptz,
  mail_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (entitlement_id, grant_starts_at),
  constraint ultra_grant_notices_mail_status_check
    check (mail_status in (
      'pending', 'claimed', 'sent', 'failed', 'skipped_legacy'
    ))
);

create index if not exists ultra_grant_notices_user_id_idx
  on public.ultra_grant_notices (user_id);

comment on table public.ultra_grant_notices is
  'Per-unlock seen state and mail claim for test_group / admin_grant Ultra. Writes only via tight RPCs.';

-- Existing grants: skip retrospective mail, leave notice unseen.
insert into public.ultra_grant_notices (
  entitlement_id,
  grant_starts_at,
  user_id,
  notice_seen_at,
  mail_status
)
select
  e.id,
  e.starts_at,
  e.user_id,
  null,
  'skipped_legacy'
from public.user_entitlements e
where e.plan_id = 'ultra'
  and e.source in ('test_group', 'admin_grant')
on conflict (entitlement_id, grant_starts_at) do nothing;

alter table public.ultra_grant_notices enable row level security;
alter table public.ultra_grant_notices force row level security;

drop policy if exists ultra_grant_notices_select_own on public.ultra_grant_notices;
create policy ultra_grant_notices_select_own
  on public.ultra_grant_notices
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.ultra_grant_notices from public, anon, authenticated;
grant select on table public.ultra_grant_notices to authenticated;
grant select, insert, update, delete on table public.ultra_grant_notices to service_role;

-- ---------------------------------------------------------------------------
-- Internal helpers (locked)
-- ---------------------------------------------------------------------------
create or replace function public._ultra_grant_notice_lock(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(
    hashtextextended(
      p_entitlement_id::text || ':' || p_grant_starts_at::text,
      1
    )
  );
end;
$$;

revoke all on function public._ultra_grant_notice_lock(uuid, timestamptz)
  from public, anon, authenticated;

create or replace function public._ensure_ultra_grant_notice_row(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz,
  p_user_id uuid
)
returns public.ultra_grant_notices
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.ultra_grant_notices%rowtype;
begin
  insert into public.ultra_grant_notices (
    entitlement_id,
    grant_starts_at,
    user_id,
    mail_status
  ) values (
    p_entitlement_id,
    p_grant_starts_at,
    p_user_id,
    'pending'
  )
  on conflict (entitlement_id, grant_starts_at) do nothing;

  select n.*
  into v_row
  from public.ultra_grant_notices n
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
  for update;

  return v_row;
end;
$$;

revoke all on function public._ensure_ultra_grant_notice_row(uuid, timestamptz, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- User RPCs: read pending notice / mark own grants seen. auth.uid() only.
-- ---------------------------------------------------------------------------
create or replace function public.get_pending_ultra_grant_notice()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_ends timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '42501';
  end if;

  select max(e.ends_at)
  into v_ends
  from public.user_entitlements e
  left join public.ultra_grant_notices n
    on n.entitlement_id = e.id
   and n.grant_starts_at = e.starts_at
  where e.user_id = v_uid
    and e.plan_id = 'ultra'
    and e.source in ('test_group', 'admin_grant')
    and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
    and n.notice_seen_at is null;

  if v_ends is null then
    return jsonb_build_object('show', false, 'ends_at', null);
  end if;

  return jsonb_build_object('show', true, 'ends_at', v_ends);
end;
$$;

create or replace function public.mark_ultra_grant_notices_seen()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_grant record;
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '42501';
  end if;

  for v_grant in
    select e.id, e.starts_at, e.user_id
    from public.user_entitlements e
    left join public.ultra_grant_notices n
      on n.entitlement_id = e.id
     and n.grant_starts_at = e.starts_at
    where e.user_id = v_uid
      and e.plan_id = 'ultra'
      and e.source in ('test_group', 'admin_grant')
      and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
      and n.notice_seen_at is null
  loop
    perform public._ensure_ultra_grant_notice_row(
      v_grant.id, v_grant.starts_at, v_grant.user_id
    );
    update public.ultra_grant_notices n
    set
      notice_seen_at = coalesce(n.notice_seen_at, now()),
      updated_at = now()
    where n.entitlement_id = v_grant.id
      and n.grant_starts_at = v_grant.starts_at
      and n.user_id = v_uid;
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('ok', true, 'marked', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- service_role mail RPCs. Recipient comes from auth.users, never the client.
-- ---------------------------------------------------------------------------
create or replace function public.claim_ultra_grant_mail(p_entitlement_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ent public.user_entitlements%rowtype;
  v_row public.ultra_grant_notices%rowtype;
  v_email text;
  v_stale interval := interval '2 minutes';
begin
  if p_entitlement_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  select e.*
  into v_ent
  from public.user_entitlements e
  where e.id = p_entitlement_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_ent.plan_id <> 'ultra'
     or v_ent.source not in ('test_group', 'admin_grant') then
    return jsonb_build_object('ok', false, 'reason', 'out_of_scope');
  end if;

  if not public.entitlement_is_active(
    v_ent.starts_at, v_ent.ends_at, v_ent.revoked_at
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_active');
  end if;

  perform public._ultra_grant_notice_lock(v_ent.id, v_ent.starts_at);
  v_row := public._ensure_ultra_grant_notice_row(
    v_ent.id, v_ent.starts_at, v_ent.user_id
  );

  if v_row.mail_status = 'skipped_legacy' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'skipped_legacy',
      'entitlement_id', v_ent.id,
      'grant_starts_at', v_ent.starts_at
    );
  end if;

  if v_row.mail_status = 'sent' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_sent',
      'entitlement_id', v_ent.id,
      'grant_starts_at', v_ent.starts_at
    );
  end if;

  if v_row.mail_status = 'claimed'
     and v_row.mail_claimed_at is not null
     and v_row.mail_claimed_at > now() - v_stale then
    return jsonb_build_object(
      'ok', false,
      'reason', 'in_flight',
      'entitlement_id', v_ent.id,
      'grant_starts_at', v_ent.starts_at
    );
  end if;

  select nullif(trim(u.email), '')
  into v_email
  from auth.users u
  where u.id = v_ent.user_id;

  if v_email is null then
    return jsonb_build_object(
      'ok', false,
      'reason', 'no_email',
      'entitlement_id', v_ent.id
    );
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'claimed',
    mail_claimed_at = now(),
    updated_at = now()
  where n.entitlement_id = v_ent.id
    and n.grant_starts_at = v_ent.starts_at;

  return jsonb_build_object(
    'ok', true,
    'entitlement_id', v_ent.id,
    'user_id', v_ent.user_id,
    'grant_starts_at', v_ent.starts_at,
    'ends_at', v_ent.ends_at,
    'email', v_email,
    'source', v_ent.source
  );
end;
$$;

create or replace function public.complete_ultra_grant_mail(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  perform public._ultra_grant_notice_lock(p_entitlement_id, p_grant_starts_at);

  select n.mail_status
  into v_status
  from public.ultra_grant_notices n
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
  for update;

  if v_status is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_status = 'sent' then
    return jsonb_build_object('ok', true, 'already_sent', true);
  end if;
  if v_status <> 'claimed' then
    return jsonb_build_object('ok', false, 'reason', 'not_claimed');
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'sent',
    mail_sent_at = now(),
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at;

  return jsonb_build_object('ok', true, 'already_sent', false);
end;
$$;

create or replace function public.release_ultra_grant_mail(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  perform public._ultra_grant_notice_lock(p_entitlement_id, p_grant_starts_at);

  select n.mail_status
  into v_status
  from public.ultra_grant_notices n
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
  for update;

  if v_status is null then
    return jsonb_build_object('ok', true, 'released', false);
  end if;
  if v_status = 'sent' or v_status = 'skipped_legacy' then
    return jsonb_build_object('ok', true, 'released', false);
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'failed',
    mail_claimed_at = null,
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
    and n.mail_status in ('claimed', 'failed', 'pending');

  return jsonb_build_object('ok', true, 'released', true);
end;
$$;

create or replace function public.peek_ultra_grant_mail_active(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ent public.user_entitlements%rowtype;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  select e.*
  into v_ent
  from public.user_entitlements e
  where e.id = p_entitlement_id;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'active', false);
  end if;

  if v_ent.starts_at is distinct from p_grant_starts_at then
    return jsonb_build_object('ok', false, 'reason', 'stale_unlock', 'active', false);
  end if;

  if v_ent.plan_id <> 'ultra'
     or v_ent.source not in ('test_group', 'admin_grant')
     or not public.entitlement_is_active(
       v_ent.starts_at, v_ent.ends_at, v_ent.revoked_at
     ) then
    return jsonb_build_object('ok', false, 'reason', 'not_active', 'active', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'ends_at', v_ent.ends_at,
    'user_id', v_ent.user_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: fail closed.
-- ---------------------------------------------------------------------------
revoke all on function public.get_pending_ultra_grant_notice()
  from public, anon, authenticated;
revoke all on function public.mark_ultra_grant_notices_seen()
  from public, anon, authenticated;
revoke all on function public.claim_ultra_grant_mail(uuid)
  from public, anon, authenticated;
revoke all on function public.complete_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.release_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.peek_ultra_grant_mail_active(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public._ultra_grant_notice_lock(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public._ensure_ultra_grant_notice_row(uuid, timestamptz, uuid)
  from public, anon, authenticated;

grant execute on function public.get_pending_ultra_grant_notice() to authenticated;
grant execute on function public.mark_ultra_grant_notices_seen() to authenticated;

grant execute on function public.claim_ultra_grant_mail(uuid) to service_role;
grant execute on function public.complete_ultra_grant_mail(uuid, timestamptz) to service_role;
grant execute on function public.release_ultra_grant_mail(uuid, timestamptz) to service_role;
grant execute on function public.peek_ultra_grant_mail_active(uuid, timestamptz) to service_role;

comment on function public.get_pending_ultra_grant_notice() is
  'Caller-only: unseen currently effective test_group/admin_grant Ultra notice, latest end date.';
comment on function public.mark_ultra_grant_notices_seen() is
  'Caller-only: mark all currently effective unseen Ultra grant notices as seen.';
comment on function public.claim_ultra_grant_mail(uuid) is
  'service_role: atomically claim one Ultra grant mail. Returns recipient from auth.users.';
comment on function public.complete_ultra_grant_mail(uuid, timestamptz) is
  'service_role: mark a claimed Ultra grant mail as sent.';
comment on function public.release_ultra_grant_mail(uuid, timestamptz) is
  'service_role: release a failed Ultra grant mail claim so it can be retried.';
comment on function public.peek_ultra_grant_mail_active(uuid, timestamptz) is
  'service_role: re-check that the claimed unlock is still currently effective.';
