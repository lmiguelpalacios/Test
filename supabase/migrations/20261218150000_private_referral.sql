-- FiBuFlow private customer referral (repo only)
-- Personal link → attribution → 1 month Ultra for referrer on first successful
-- Flow purchase OR Ultra subscribe. One successful referral per person.
-- No self-referral. No reward on Ultra renewals. Refunds revoke + block re-reward.
-- Reward = user_entitlements source=referral (own Ultra entitlement source).
-- DO NOT apply to production nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets in this file. No school referral entity.

-- ---------------------------------------------------------------------------
-- referral_codes — one personal code per auth user
-- ---------------------------------------------------------------------------
create table public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  constraint referral_codes_code_format check (
    code ~ '^[A-Z0-9]{6,12}$'
  )
);

create unique index referral_codes_code_uidx
  on public.referral_codes (code);

comment on table public.referral_codes is
  'Personal referral codes. One code per user; used in /empfehlung?ref=CODE links.';

-- ---------------------------------------------------------------------------
-- referral_attributions — referred person → referrer (at most one per person)
-- ---------------------------------------------------------------------------
create table public.referral_attributions (
  referred_user_id uuid primary key references auth.users (id) on delete cascade,
  referrer_user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  attributed_at timestamptz not null default now(),
  -- pending: attributed, awaiting first Flow/Ultra success
  -- rewarded: referrer received 1 month Ultra
  -- revoked: refund revoked the reward (terminal; blocks re-reward)
  -- blocked: self-ref / abuse / terminal block without reward
  status text not null default 'pending'
    check (status in ('pending', 'rewarded', 'revoked', 'blocked')),
  qualifying_plan text
    check (qualifying_plan is null or qualifying_plan in ('flow', 'ultra')),
  -- Stripe source_ref that triggered the reward (payment_intent / subscription)
  qualifying_source_ref text,
  -- Optional PaymentIntent for Ultra subscription initial charges (Charge
  -- refunds often only expose pi_… + invoice, not sub_…).
  qualifying_payment_intent_id text,
  reward_entitlement_id uuid references public.user_entitlements (id) on delete set null,
  rewarded_at timestamptz,
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint referral_attributions_no_self
    check (referred_user_id <> referrer_user_id)
);

create index referral_attributions_referrer_idx
  on public.referral_attributions (referrer_user_id);

create index referral_attributions_qualifying_ref_idx
  on public.referral_attributions (qualifying_source_ref)
  where qualifying_source_ref is not null;

create index referral_attributions_qualifying_pi_idx
  on public.referral_attributions (qualifying_payment_intent_id)
  where qualifying_payment_intent_id is not null;

comment on table public.referral_attributions is
  'One attribution per referred user. Reward only once; refunds → revoked (no re-reward).';
comment on column public.referral_attributions.qualifying_source_ref is
  'Stripe source_ref of the first successful Flow payment or Ultra subscribe (not renew).';
comment on column public.referral_attributions.qualifying_payment_intent_id is
  'Optional Stripe payment_intent for the qualifying purchase (helps Ultra charge.refunded correlation).';

-- ---------------------------------------------------------------------------
-- referral_audit_log — append-only audit trail
-- ---------------------------------------------------------------------------
create table public.referral_audit_log (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_user_id uuid references auth.users (id) on delete set null,
  referrer_user_id uuid references auth.users (id) on delete set null,
  referred_user_id uuid references auth.users (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index referral_audit_log_created_idx
  on public.referral_audit_log (created_at desc);

create index referral_audit_log_referrer_idx
  on public.referral_audit_log (referrer_user_id, created_at desc);

comment on table public.referral_audit_log is
  'Append-only referral audit: code_created, attributed, reward_granted, reward_revoked, ignored_renewal, …';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.referral_ultra_duration()
returns interval
language sql
immutable
as $$
  select interval '1 month';
$$;

create or replace function public._referral_generate_code()
returns text
language plpgsql
volatile
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i int;
  v_attempt int := 0;
begin
  loop
    v_code := '';
    for v_i in 1..8 loop
      v_code := v_code || substr(
        v_alphabet,
        1 + floor(random() * length(v_alphabet))::int,
        1
      );
    end loop;

    exit when not exists (
      select 1 from public.referral_codes c where c.code = v_code
    );

    v_attempt := v_attempt + 1;
    if v_attempt > 32 then
      raise exception 'referral_code_generation_failed';
    end if;
  end loop;

  return v_code;
end;
$$;

create or replace function public._referral_audit(
  p_event_type text,
  p_actor_user_id uuid,
  p_referrer_user_id uuid,
  p_referred_user_id uuid,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.referral_audit_log (
    event_type, actor_user_id, referrer_user_id, referred_user_id, details
  ) values (
    p_event_type,
    p_actor_user_id,
    p_referrer_user_id,
    p_referred_user_id,
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.referral_ultra_duration() from public;
revoke all on function public.referral_ultra_duration() from anon;
revoke all on function public._referral_generate_code() from public;
revoke all on function public._referral_generate_code() from anon;
revoke all on function public._referral_audit(text, uuid, uuid, uuid, jsonb) from public;
revoke all on function public._referral_audit(text, uuid, uuid, uuid, jsonb) from anon;
grant execute on function public.referral_ultra_duration() to authenticated;

-- ---------------------------------------------------------------------------
-- Authenticated RPCs
-- ---------------------------------------------------------------------------
create or replace function public.ensure_my_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select c.code into v_code
  from public.referral_codes c
  where c.user_id = v_uid;

  if v_code is not null then
    return v_code;
  end if;

  v_code := public._referral_generate_code();

  -- Concurrent ensure_my_referral_code calls must not abort on PK conflict.
  insert into public.referral_codes (user_id, code)
  values (v_uid, v_code)
  on conflict (user_id) do nothing
  returning code into v_code;

  if found then
    perform public._referral_audit(
      'code_created',
      v_uid,
      v_uid,
      null,
      jsonb_build_object('code', v_code)
    );
    return v_code;
  end if;

  select c.code into v_code
  from public.referral_codes c
  where c.user_id = v_uid;

  return v_code;
end;
$$;

create or replace function public.attribute_referral(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(nullif(trim(p_code), ''));
  v_referrer uuid;
  v_existing public.referral_attributions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if v_code is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_code');
  end if;

  select c.user_id into v_referrer
  from public.referral_codes c
  where c.code = v_code;

  if v_referrer is null then
    perform public._referral_audit(
      'attribute_rejected',
      v_uid,
      null,
      v_uid,
      jsonb_build_object('code', v_code, 'reason', 'unknown_code')
    );
    return jsonb_build_object('ok', false, 'reason', 'unknown_code');
  end if;

  if v_referrer = v_uid then
    perform public._referral_audit(
      'attribute_rejected',
      v_uid,
      v_referrer,
      v_uid,
      jsonb_build_object('code', v_code, 'reason', 'self_referral')
    );
    return jsonb_build_object('ok', false, 'reason', 'self_referral');
  end if;

  select * into v_existing
  from public.referral_attributions a
  where a.referred_user_id = v_uid;

  if found then
    return jsonb_build_object(
      'ok', true,
      'reason', 'already_attributed',
      'referrer_user_id', v_existing.referrer_user_id,
      'status', v_existing.status
    );
  end if;

  -- Concurrent ReferralCapture + EmpfehlungPage must not abort on PK conflict.
  insert into public.referral_attributions (
    referred_user_id, referrer_user_id, code, status
  ) values (
    v_uid, v_referrer, v_code, 'pending'
  )
  on conflict (referred_user_id) do nothing
  returning * into v_existing;

  if not found then
    select * into v_existing
    from public.referral_attributions a
    where a.referred_user_id = v_uid;

    if not found then
      return jsonb_build_object('ok', false, 'reason', 'attribute_race');
    end if;

    return jsonb_build_object(
      'ok', true,
      'reason', 'already_attributed',
      'referrer_user_id', v_existing.referrer_user_id,
      'status', v_existing.status
    );
  end if;

  perform public._referral_audit(
    'attributed',
    v_uid,
    v_referrer,
    v_uid,
    jsonb_build_object('code', v_code)
  );

  return jsonb_build_object(
    'ok', true,
    'reason', 'attributed',
    'referrer_user_id', v_referrer,
    'status', 'pending'
  );
exception
  when unique_violation then
    select * into v_existing
    from public.referral_attributions a
    where a.referred_user_id = v_uid;
    if not found then
      raise;
    end if;
    return jsonb_build_object(
      'ok', true,
      'reason', 'already_attributed',
      'referrer_user_id', v_existing.referrer_user_id,
      'status', v_existing.status
    );
end;
$$;

create or replace function public.get_my_referral_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_pending int;
  v_rewarded int;
  v_revoked int;
  v_as_referred public.referral_attributions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;

  select c.code into v_code
  from public.referral_codes c
  where c.user_id = v_uid;

  select
    count(*) filter (where a.status = 'pending'),
    count(*) filter (where a.status = 'rewarded'),
    count(*) filter (where a.status in ('revoked', 'blocked'))
  into v_pending, v_rewarded, v_revoked
  from public.referral_attributions a
  where a.referrer_user_id = v_uid;

  select * into v_as_referred
  from public.referral_attributions a
  where a.referred_user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'code', v_code,
    'stats', jsonb_build_object(
      'pending', coalesce(v_pending, 0),
      'rewarded', coalesce(v_rewarded, 0),
      'revoked_or_blocked', coalesce(v_revoked, 0)
    ),
    'as_referred', case
      when v_as_referred.referred_user_id is null then null
      else jsonb_build_object(
        'referrer_user_id', v_as_referred.referrer_user_id,
        'code', v_as_referred.code,
        'status', v_as_referred.status,
        'attributed_at', v_as_referred.attributed_at
      )
    end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Service-role reward / revoke (Stripe webhook). SECURITY DEFINER; no grants
-- to anon/authenticated — called with service_role which bypasses GRANT checks
-- on DEFINER when execute is granted to service_role via postgres defaults, or
-- via explicit grant to service_role below.
-- ---------------------------------------------------------------------------
drop function if exists public.try_complete_referral_reward(uuid, text, text, boolean);
drop function if exists public.revoke_referral_reward_for_purchase(text);

create or replace function public.try_complete_referral_reward(
  p_referred_user_id uuid,
  p_plan text,
  p_source_ref text,
  p_is_renewal boolean default false,
  p_payment_intent_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attr public.referral_attributions%rowtype;
  v_starts timestamptz := now();
  v_ends timestamptz;
  v_entitlement_id uuid;
  v_payment_intent text := nullif(trim(coalesce(p_payment_intent_id, '')), '');
begin
  if p_referred_user_id is null
     or nullif(trim(coalesce(p_source_ref, '')), '') is null
     or p_plan not in ('flow', 'ultra') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  -- Recurring Ultra renewals never reward.
  if coalesce(p_is_renewal, false) then
    perform public._referral_audit(
      'ignored_renewal',
      null,
      null,
      p_referred_user_id,
      jsonb_build_object(
        'plan', p_plan,
        'source_ref', p_source_ref
      )
    );
    return jsonb_build_object('ok', false, 'reason', 'ignored_renewal');
  end if;

  select * into v_attr
  from public.referral_attributions a
  where a.referred_user_id = p_referred_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_attribution');
  end if;

  if v_attr.status = 'rewarded' then
    return jsonb_build_object('ok', false, 'reason', 'already_rewarded');
  end if;

  if v_attr.status in ('revoked', 'blocked') then
    perform public._referral_audit(
      'reward_blocked',
      null,
      v_attr.referrer_user_id,
      p_referred_user_id,
      jsonb_build_object(
        'status', v_attr.status,
        'plan', p_plan,
        'source_ref', p_source_ref
      )
    );
    return jsonb_build_object('ok', false, 'reason', 'blocked_or_revoked');
  end if;

  -- status = pending → grant 1 month Ultra to referrer (source=referral).
  v_ends := v_starts + public.referral_ultra_duration();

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
    v_attr.referrer_user_id,
    null,
    'ultra',
    'referral',
    v_attr.referred_user_id::text,
    v_starts,
    v_ends,
    jsonb_build_object(
      'grant_kind', 'referral_ultra',
      'referred_user_id', v_attr.referred_user_id,
      'qualifying_plan', p_plan,
      'qualifying_source_ref', p_source_ref,
      'code', v_attr.code
    )
  )
  returning id into v_entitlement_id;

  update public.referral_attributions a
  set
    status = 'rewarded',
    qualifying_plan = p_plan,
    qualifying_source_ref = p_source_ref,
    qualifying_payment_intent_id = coalesce(
      v_payment_intent,
      case
        when p_source_ref like 'pi_%' then p_source_ref
        else null
      end
    ),
    reward_entitlement_id = v_entitlement_id,
    rewarded_at = v_starts,
    updated_at = v_starts
  where a.referred_user_id = p_referred_user_id;

  perform public._referral_audit(
    'reward_granted',
    null,
    v_attr.referrer_user_id,
    p_referred_user_id,
    jsonb_build_object(
      'plan', p_plan,
      'source_ref', p_source_ref,
      'payment_intent_id', coalesce(
        v_payment_intent,
        case when p_source_ref like 'pi_%' then p_source_ref else null end
      ),
      'entitlement_id', v_entitlement_id,
      'ends_at', v_ends,
      'ultra_months', 1
    )
  );

  return jsonb_build_object(
    'ok', true,
    'reason', 'reward_granted',
    'referrer_user_id', v_attr.referrer_user_id,
    'entitlement_id', v_entitlement_id,
    'ends_at', v_ends,
    'plan_id', 'ultra',
    'source', 'referral'
  );
end;
$$;

create or replace function public.revoke_referral_reward_for_purchase(
  p_source_ref text default null,
  p_payment_intent_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_attr public.referral_attributions%rowtype;
  v_now timestamptz := now();
  v_ref text := nullif(trim(coalesce(p_source_ref, '')), '');
  v_payment_intent text := nullif(trim(coalesce(p_payment_intent_id, '')), '');
begin
  if v_ref is null and v_payment_intent is null then
    return jsonb_build_object('ok', false, 'reason', 'invalid_args');
  end if;

  -- Match Ultra subscription rewards by sub_… source_ref and/or the Charge's
  -- payment_intent (Charge.refunded often has pi_… + invoice, not subscription).
  select * into v_attr
  from public.referral_attributions a
  where (
      (v_ref is not null and a.qualifying_source_ref = v_ref)
      or (
        v_payment_intent is not null
        and a.qualifying_payment_intent_id = v_payment_intent
      )
      or (
        v_payment_intent is not null
        and a.qualifying_source_ref = v_payment_intent
      )
    )
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_matching_reward');
  end if;

  if v_attr.status = 'revoked' then
    return jsonb_build_object('ok', false, 'reason', 'already_revoked');
  end if;

  -- Revoke only the referral Ultra grant (never Stripe / test_group / Flow).
  if v_attr.reward_entitlement_id is not null then
    update public.user_entitlements e
    set
      revoked_at = v_now,
      updated_at = v_now,
      metadata = coalesce(e.metadata, '{}'::jsonb) || jsonb_build_object(
        'revoke_reason', 'referral_purchase_refunded'
      )
    where e.id = v_attr.reward_entitlement_id
      and e.source = 'referral'
      and e.revoked_at is null;
  else
    update public.user_entitlements e
    set
      revoked_at = v_now,
      updated_at = v_now
    where e.user_id = v_attr.referrer_user_id
      and e.source = 'referral'
      and e.source_ref = v_attr.referred_user_id::text
      and e.plan_id = 'ultra'
      and e.revoked_at is null;
  end if;

  update public.referral_attributions a
  set
    status = 'revoked',
    revoked_at = v_now,
    updated_at = v_now
  where a.referred_user_id = v_attr.referred_user_id;

  perform public._referral_audit(
    'reward_revoked',
    null,
    v_attr.referrer_user_id,
    v_attr.referred_user_id,
    jsonb_build_object(
      'source_ref', coalesce(v_ref, v_attr.qualifying_source_ref),
      'payment_intent_id', coalesce(
        v_payment_intent,
        v_attr.qualifying_payment_intent_id
      ),
      'previous_status', v_attr.status,
      'block_re_reward', true
    )
  );

  return jsonb_build_object(
    'ok', true,
    'reason', 'reward_revoked',
    'referrer_user_id', v_attr.referrer_user_id,
    'referred_user_id', v_attr.referred_user_id
  );
end;
$$;

revoke all on function public.ensure_my_referral_code() from public;
revoke all on function public.ensure_my_referral_code() from anon;
revoke all on function public.attribute_referral(text) from public;
revoke all on function public.attribute_referral(text) from anon;
revoke all on function public.get_my_referral_dashboard() from public;
revoke all on function public.get_my_referral_dashboard() from anon;
revoke all on function public.try_complete_referral_reward(uuid, text, text, boolean, text) from public;
revoke all on function public.try_complete_referral_reward(uuid, text, text, boolean, text) from anon;
revoke all on function public.try_complete_referral_reward(uuid, text, text, boolean, text) from authenticated;
revoke all on function public.revoke_referral_reward_for_purchase(text, text) from public;
revoke all on function public.revoke_referral_reward_for_purchase(text, text) from anon;
revoke all on function public.revoke_referral_reward_for_purchase(text, text) from authenticated;

grant execute on function public.ensure_my_referral_code() to authenticated;
grant execute on function public.attribute_referral(text) to authenticated;
grant execute on function public.get_my_referral_dashboard() to authenticated;
-- service_role bypasses RLS and typically can execute DEFINER functions; grant
-- explicitly so PostgREST rpc from the webhook Worker is allowed.
grant execute on function public.try_complete_referral_reward(uuid, text, text, boolean, text) to service_role;
grant execute on function public.revoke_referral_reward_for_purchase(text, text) to service_role;

comment on function public.ensure_my_referral_code is
  'Get or create the caller''s personal referral code.';
comment on function public.attribute_referral is
  'Attribute the caller to a referrer code. Rejects self-referral; one attribution per person.';
comment on function public.get_my_referral_dashboard is
  'Caller code + pending/rewarded stats + own attribution status.';
comment on function public.try_complete_referral_reward is
  'Stripe webhook: on first Flow purchase or Ultra subscribe, grant referrer 1 month Ultra (source=referral). Ignores renewals.';
comment on function public.revoke_referral_reward_for_purchase is
  'Stripe webhook: refund of the qualifying purchase revokes referral Ultra and blocks re-reward.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.referral_codes enable row level security;
alter table public.referral_codes force row level security;
alter table public.referral_attributions enable row level security;
alter table public.referral_attributions force row level security;
alter table public.referral_audit_log enable row level security;
alter table public.referral_audit_log force row level security;

-- Own code readable; mutations via ensure_my_referral_code.
create policy referral_codes_select_own
  on public.referral_codes for select to authenticated
  using (user_id = auth.uid());

-- Referrer sees their referrals; referred sees own attribution row.
create policy referral_attributions_select_own
  on public.referral_attributions for select to authenticated
  using (
    referrer_user_id = auth.uid()
    or referred_user_id = auth.uid()
  );

-- Audit: referrer or actor may read own events (no client inserts).
create policy referral_audit_log_select_own
  on public.referral_audit_log for select to authenticated
  using (
    actor_user_id = auth.uid()
    or referrer_user_id = auth.uid()
    or referred_user_id = auth.uid()
  );

grant select on table public.referral_codes to authenticated;
grant select on table public.referral_attributions to authenticated;
grant select on table public.referral_audit_log to authenticated;
-- No INSERT/UPDATE/DELETE for authenticated — RPCs / service_role only.
