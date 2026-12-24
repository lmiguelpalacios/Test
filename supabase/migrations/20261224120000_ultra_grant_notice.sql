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
--
-- Mail send boundary: claim -> begin_ultra_grant_mail_send (status sending)
-- -> Resend without holding a DB lock -> complete. A revoke that lands while
-- the row is still claimed invalidates that claim. A revoke that lands only
-- after the transition to sending does not cancel the mail; that mail counts
-- as already sent. Revoke itself never fails because of mail status.
--
-- Lock order everywhere: user_entitlements row first, then the notice
-- advisory lock, then the ultra_grant_notices row. The revoke trigger already
-- holds the entitlement row from the UPDATE, then takes the advisory lock.
-- mark_ultra_grant_notices_seen locks entitlements in entitlement_id order
-- before the advisory lock, so it cannot deadlock with claim/begin.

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
  mail_last_attempt_at timestamptz,
  mail_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (entitlement_id, grant_starts_at),
  constraint ultra_grant_notices_mail_status_check
    check (mail_status in (
      'pending', 'claimed', 'sending', 'sent', 'failed', 'skipped_legacy'
    ))
);

alter table public.ultra_grant_notices
  drop constraint if exists ultra_grant_notices_mail_status_check;
alter table public.ultra_grant_notices
  add constraint ultra_grant_notices_mail_status_check
  check (mail_status in (
    'pending', 'claimed', 'sending', 'sent', 'failed', 'skipped_legacy'
  ));

alter table public.ultra_grant_notices
  add column if not exists mail_last_attempt_at timestamptz;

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

-- Old preview RPC. Replaced by begin_ultra_grant_mail_send.
drop function if exists public.peek_ultra_grant_mail_active(uuid, timestamptz);
drop function if exists public.mark_ultra_grant_notices_seen();
drop function if exists public.list_open_ultra_grant_mails(uuid, uuid);

-- ---------------------------------------------------------------------------
-- Internal helpers (locked).
-- Lock order everywhere: entitlement row, then notice advisory lock, then
-- notice row. Revoke updates the entitlement first, so the trigger follows
-- the same order and cannot deadlock with a send.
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

-- Invalidate a not-yet-sent claim. Sending / sent stay as they are: once
-- begin_ultra_grant_mail_send has committed, the mail counts as already sent.
-- Errors are swallowed so a mail-status problem can never fail the revoke.
create or replace function public._invalidate_unsent_ultra_grant_mail(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public._ultra_grant_notice_lock(p_entitlement_id, p_grant_starts_at);

  update public.ultra_grant_notices n
  set
    mail_status = 'failed',
    mail_claimed_at = null,
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
    and n.mail_status = 'claimed';
exception
  when others then
    -- Revoke itself must never fail because of mail status.
    null;
end;
$$;

revoke all on function public._invalidate_unsent_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;

create or replace function public._ultra_grant_mail_on_entitlement_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Revoke itself must never fail because of mail status.
  begin
    if tg_op <> 'UPDATE' then
      return new;
    end if;

    if old.plan_id = 'ultra'
       and old.source in ('test_group', 'admin_grant')
       and (
         new.revoked_at is not null
         or new.starts_at is distinct from old.starts_at
         or new.plan_id is distinct from old.plan_id
         or new.source is distinct from old.source
       ) then
      perform public._invalidate_unsent_ultra_grant_mail(old.id, old.starts_at);
    end if;
  exception
    when others then
      null;
  end;

  return new;
end;
$$;

revoke all on function public._ultra_grant_mail_on_entitlement_change()
  from public, anon, authenticated;

drop trigger if exists ultra_grant_mail_on_entitlement_change
  on public.user_entitlements;
create trigger ultra_grant_mail_on_entitlement_change
  after update of revoked_at, starts_at, plan_id, source
  on public.user_entitlements
  for each row
  execute function public._ultra_grant_mail_on_entitlement_change();

-- ---------------------------------------------------------------------------
-- User RPCs: read pending notice / mark only the displayed unlocks.
-- auth.uid() only.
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
  v_unlocks jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '42501';
  end if;

  select
    max(e.ends_at),
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'entitlement_id', e.id,
          'grant_starts_at', e.starts_at
        )
        order by e.ends_at desc, e.id
      ),
      '[]'::jsonb
    )
  into v_ends, v_unlocks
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
    return jsonb_build_object(
      'show', false,
      'ends_at', null,
      'unlocks', '[]'::jsonb
    );
  end if;

  return jsonb_build_object(
    'show', true,
    'ends_at', v_ends,
    'unlocks', v_unlocks
  );
end;
$$;

create or replace function public.mark_ultra_grant_notices_seen(p_unlocks jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_item record;
  v_entitlement_id uuid;
  v_starts timestamptz;
  v_locked uuid;
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated'
      using errcode = '42501';
  end if;

  if p_unlocks is null or jsonb_typeof(p_unlocks) <> 'array' then
    return jsonb_build_object('ok', true, 'marked', 0);
  end if;

  -- Fixed entitlement_id order. Lock the entitlement row before the advisory
  -- lock so claim/begin (same order) cannot deadlock with this insert.
  for v_item in
    select
      parsed.entitlement_id,
      parsed.grant_starts_at
    from (
      select
        case
          when value->>'entitlement_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then (value->>'entitlement_id')::uuid
          else null
        end as entitlement_id,
        case
          when value->>'grant_starts_at' is null then null
          else (value->>'grant_starts_at')::timestamptz
        end as grant_starts_at
      from jsonb_array_elements(p_unlocks)
    ) parsed
    where parsed.entitlement_id is not null
      and parsed.grant_starts_at is not null
    order by parsed.entitlement_id, parsed.grant_starts_at
  loop
    v_entitlement_id := v_item.entitlement_id;
    v_starts := v_item.grant_starts_at;

    select e.id
    into v_locked
    from public.user_entitlements e
    where e.id = v_entitlement_id
      and e.user_id = v_uid
      and e.starts_at = v_starts
      and e.plan_id = 'ultra'
      and e.source in ('test_group', 'admin_grant')
    for update;

    if v_locked is null then
      continue;
    end if;

    perform public._ultra_grant_notice_lock(v_entitlement_id, v_starts);
    perform public._ensure_ultra_grant_notice_row(
      v_entitlement_id, v_starts, v_uid
    );

    update public.ultra_grant_notices n
    set
      notice_seen_at = coalesce(n.notice_seen_at, now()),
      updated_at = now()
    where n.entitlement_id = v_entitlement_id
      and n.grant_starts_at = v_starts
      and n.user_id = v_uid
      and n.notice_seen_at is null;

    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'marked', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- service_role mail RPCs. Recipient comes from auth.users, never the client.
-- ---------------------------------------------------------------------------
create or replace function public.list_open_ultra_grant_mails(
  p_user_id uuid default null,
  p_group_id uuid default null,
  p_exclude uuid[] default '{}'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_limit int := 5;
  v_stale interval := interval '2 minutes';
  v_exclude uuid[] := coalesce(p_exclude, '{}');
  v_ids jsonb;
  v_remaining int;
  v_untried int;
  v_in_flight int;
begin
  if p_user_id is null and p_group_id is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  -- Fresh claimed/sending rows stay out of ids and remaining so a retry
  -- cannot start a parallel send. p_exclude must not hide this count.
  select count(*)::int
  into v_in_flight
  from public.user_entitlements e
  join public.ultra_grant_notices n
    on n.entitlement_id = e.id
   and n.grant_starts_at = e.starts_at
  where e.plan_id = 'ultra'
    and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
    and (
      (
        p_group_id is not null
        and e.source = 'test_group'
        and e.source_ref = p_group_id::text
        and (p_user_id is null or e.user_id = p_user_id)
      )
      or (
        p_group_id is null
        and p_user_id is not null
        and e.source = 'admin_grant'
        and e.user_id = p_user_id
      )
    )
    and n.mail_status in ('claimed', 'sending')
    and n.mail_claimed_at is not null
    and n.mail_claimed_at > now() - v_stale;

  with open_rows as (
    select
      e.id,
      n.mail_last_attempt_at,
      (
        n.mail_last_attempt_at is null
        and coalesce(n.mail_status, 'pending') = 'pending'
      ) as untried
    from public.user_entitlements e
    left join public.ultra_grant_notices n
      on n.entitlement_id = e.id
     and n.grant_starts_at = e.starts_at
    where e.plan_id = 'ultra'
      and public.entitlement_is_active(e.starts_at, e.ends_at, e.revoked_at)
      and not (e.id = any (v_exclude))
      and (
        (
          p_group_id is not null
          and e.source = 'test_group'
          and e.source_ref = p_group_id::text
          and (p_user_id is null or e.user_id = p_user_id)
        )
        or (
          p_group_id is null
          and p_user_id is not null
          and e.source = 'admin_grant'
          and e.user_id = p_user_id
        )
      )
      and coalesce(n.mail_status, 'pending') not in ('sent', 'skipped_legacy')
      and not (
        coalesce(n.mail_status, 'pending') in ('claimed', 'sending')
        and n.mail_claimed_at is not null
        and n.mail_claimed_at > now() - v_stale
      )
  )
  select
    coalesce(
      (
        select jsonb_agg(batch.id order by batch.untried desc, batch.mail_last_attempt_at nulls first, batch.id)
        from (
          select o.id, o.untried, o.mail_last_attempt_at
          from open_rows o
          order by o.untried desc, o.mail_last_attempt_at nulls first, o.id
          limit v_limit
        ) batch
      ),
      '[]'::jsonb
    ),
    (select count(*)::int from open_rows),
    (select count(*)::int from open_rows where untried)
  into v_ids, v_remaining, v_untried;

  return jsonb_build_object(
    'ok', true,
    'ids', v_ids,
    'remaining', coalesce(v_remaining, 0),
    'untried', coalesce(v_untried, 0),
    'in_flight', coalesce(v_in_flight, 0)
  );
end;
$$;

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

  if v_row.mail_status in ('claimed', 'sending')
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
    -- Record the attempt so a missing address cannot stay first forever.
    update public.ultra_grant_notices n
    set
      mail_status = 'failed',
      mail_claimed_at = null,
      mail_last_attempt_at = now(),
      updated_at = now()
    where n.entitlement_id = v_ent.id
      and n.grant_starts_at = v_ent.starts_at
      and n.mail_status is distinct from 'sent'
      and n.mail_status is distinct from 'skipped_legacy';

    return jsonb_build_object(
      'ok', false,
      'reason', 'no_email',
      'entitlement_id', v_ent.id,
      'grant_starts_at', v_ent.starts_at
    );
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'claimed',
    mail_claimed_at = now(),
    mail_last_attempt_at = now(),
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

-- Atomic last check before Resend. Locks entitlement then notice, verifies
-- the claim and that this exact unlock is still active, then sets sending.
-- The DB lock is released when this function returns; it is not held across
-- the HTTP call to Resend.
create or replace function public.begin_ultra_grant_mail_send(
  p_entitlement_id uuid,
  p_grant_starts_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ent public.user_entitlements%rowtype;
  v_row public.ultra_grant_notices%rowtype;
  v_email text;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  select e.*
  into v_ent
  from public.user_entitlements e
  where e.id = p_entitlement_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found', 'active', false);
  end if;

  perform public._ultra_grant_notice_lock(p_entitlement_id, p_grant_starts_at);

  select n.*
  into v_row
  from public.ultra_grant_notices n
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
  for update;

  if v_row.entitlement_id is null then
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

  if v_row.mail_status = 'sent' then
    return jsonb_build_object('ok', false, 'reason', 'already_sent', 'active', true);
  end if;

  if v_row.mail_status <> 'claimed' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'not_claimed',
      'active', true,
      'mail_status', v_row.mail_status
    );
  end if;

  select nullif(trim(u.email), '')
  into v_email
  from auth.users u
  where u.id = v_ent.user_id;

  if v_email is null or v_ent.ends_at is null then
    return jsonb_build_object('ok', false, 'reason', 'no_email', 'active', true);
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'sending',
    mail_claimed_at = now(),
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
    and n.mail_status = 'claimed';

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_claimed', 'active', true);
  end if;

  return jsonb_build_object(
    'ok', true,
    'active', true,
    'entitlement_id', v_ent.id,
    'grant_starts_at', v_ent.starts_at,
    'ends_at', v_ent.ends_at,
    'email', v_email,
    'user_id', v_ent.user_id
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
  v_ent_id uuid;
  v_status text;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  -- Same lock order as claim/begin/revoke: entitlement, then notice.
  select e.id
  into v_ent_id
  from public.user_entitlements e
  where e.id = p_entitlement_id
  for update;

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
  -- complete may only finish a valid sending row. A revoke after sending
  -- does not block this: the mail already counts as sent.
  if v_status <> 'sending' then
    return jsonb_build_object('ok', false, 'reason', 'not_sending');
  end if;

  update public.ultra_grant_notices n
  set
    mail_status = 'sent',
    mail_sent_at = now(),
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
    and n.mail_status = 'sending';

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
  v_ent_id uuid;
  v_status text;
begin
  if p_entitlement_id is null or p_grant_starts_at is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  select e.id
  into v_ent_id
  from public.user_entitlements e
  where e.id = p_entitlement_id
  for update;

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

  -- Stuck claimed or sending rows become failed and stay retryable with the
  -- same Resend Idempotency-Key.
  update public.ultra_grant_notices n
  set
    mail_status = 'failed',
    mail_claimed_at = null,
    mail_last_attempt_at = now(),
    updated_at = now()
  where n.entitlement_id = p_entitlement_id
    and n.grant_starts_at = p_grant_starts_at
    and n.mail_status in ('claimed', 'sending', 'failed', 'pending');

  return jsonb_build_object('ok', true, 'released', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: fail closed.
-- ---------------------------------------------------------------------------
revoke all on function public.get_pending_ultra_grant_notice()
  from public, anon, authenticated;
revoke all on function public.mark_ultra_grant_notices_seen(jsonb)
  from public, anon, authenticated;
revoke all on function public.list_open_ultra_grant_mails(uuid, uuid, uuid[])
  from public, anon, authenticated;
revoke all on function public.claim_ultra_grant_mail(uuid)
  from public, anon, authenticated;
revoke all on function public.begin_ultra_grant_mail_send(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.complete_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public.release_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public._ultra_grant_notice_lock(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public._ensure_ultra_grant_notice_row(uuid, timestamptz, uuid)
  from public, anon, authenticated;
revoke all on function public._invalidate_unsent_ultra_grant_mail(uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function public._ultra_grant_mail_on_entitlement_change()
  from public, anon, authenticated;

grant execute on function public.get_pending_ultra_grant_notice() to authenticated;
grant execute on function public.mark_ultra_grant_notices_seen(jsonb) to authenticated;

grant execute on function public.list_open_ultra_grant_mails(uuid, uuid, uuid[]) to service_role;
grant execute on function public.claim_ultra_grant_mail(uuid) to service_role;
grant execute on function public.begin_ultra_grant_mail_send(uuid, timestamptz) to service_role;
grant execute on function public.complete_ultra_grant_mail(uuid, timestamptz) to service_role;
grant execute on function public.release_ultra_grant_mail(uuid, timestamptz) to service_role;

comment on function public.get_pending_ultra_grant_notice() is
  'Caller-only: unseen currently effective test_group/admin_grant Ultra notice, latest end date, and the unlocks that notice covers.';
comment on function public.mark_ultra_grant_notices_seen(jsonb) is
  'Caller-only: lock own entitlements in id order, then mark only the listed unlocks as seen.';
comment on function public.list_open_ultra_grant_mails(uuid, uuid, uuid[]) is
  'service_role: up to 5 still-open mail ids, plus in_flight count of fresh claimed/sending unlocks. Never-tried first, then oldest failed attempt. No email addresses.';
comment on function public.claim_ultra_grant_mail(uuid) is
  'service_role: atomically claim one Ultra grant mail. Returns recipient from auth.users.';
comment on function public.begin_ultra_grant_mail_send(uuid, timestamptz) is
  'service_role: lock entitlement and notice, verify claim and active unlock, set sending. Does not hold the lock across Resend.';
comment on function public.complete_ultra_grant_mail(uuid, timestamptz) is
  'service_role: mark a sending Ultra grant mail as sent.';
comment on function public.release_ultra_grant_mail(uuid, timestamptz) is
  'service_role: release a failed or stuck Ultra grant mail so it can be retried.';
