-- FiBuFlow school referral prize (repo only)
-- €100 brutto after successful mediation + contract + payment.
-- Admin manual approve only. NO automatic payout (no Stripe transfer / no pay-out RPC).
-- Builds on school_contact_requests (PR10). DO NOT apply to nordlicht-handels without Miguel OK.
-- Never TrueFuel. No secrets in this file.

-- ---------------------------------------------------------------------------
-- school_referral_prizes — one prize candidate per referred school contact
-- ---------------------------------------------------------------------------
create table public.school_referral_prizes (
  id uuid primary key default gen_random_uuid(),
  school_contact_id uuid not null
    references public.school_contact_requests (id) on delete cascade,
  -- Empfehler (from contact.referrer_note; optional linked auth user)
  referrer_display text not null,
  referrer_email text,
  referrer_user_id uuid references auth.users (id) on delete set null,
  -- Fixed product rule: €100.00 brutto
  prize_amount_cents integer not null default 10000
    check (prize_amount_cents = 10000),
  prize_currency text not null default 'EUR'
    check (prize_currency = 'EUR'),
  prize_gross boolean not null default true
    check (prize_gross = true),
  -- Manual payment confirmation (school paid) — never auto from Stripe
  payment_confirmed boolean not null default false,
  payment_confirmed_at timestamptz,
  payment_confirmed_by uuid references auth.users (id) on delete set null,
  payment_note text,
  -- pending: waiting for contract and/or payment
  -- eligible: mediation+contract+payment met; awaiting admin approve
  -- approved: admin approved prize — payout remains manual/outside (NO auto payout)
  -- rejected: admin rejected
  -- paid_outside: admin recorded that payout happened outside the platform
  status text not null default 'pending'
    check (status in (
      'pending',
      'eligible',
      'approved',
      'rejected',
      'paid_outside'
    )),
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  approval_note text,
  rejected_at timestamptz,
  rejected_by uuid references auth.users (id) on delete set null,
  rejection_note text,
  paid_outside_at timestamptz,
  paid_outside_by uuid references auth.users (id) on delete set null,
  paid_outside_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint school_referral_prizes_contact_uidx unique (school_contact_id),
  constraint school_referral_referrer_display_nonempty
    check (length(trim(referrer_display)) > 0),
  constraint school_referral_referrer_display_len
    check (char_length(referrer_display) <= 300),
  constraint school_referral_referrer_email_format
    check (
      referrer_email is null
      or length(trim(referrer_email)) = 0
      or referrer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  constraint school_referral_payment_note_len
    check (payment_note is null or char_length(payment_note) <= 1000),
  constraint school_referral_approval_note_len
    check (approval_note is null or char_length(approval_note) <= 1000),
  constraint school_referral_rejection_note_len
    check (rejection_note is null or char_length(rejection_note) <= 1000),
  constraint school_referral_paid_outside_note_len
    check (paid_outside_note is null or char_length(paid_outside_note) <= 1000)
);

create index school_referral_prizes_status_idx
  on public.school_referral_prizes (status, created_at desc);

create index school_referral_prizes_referrer_user_idx
  on public.school_referral_prizes (referrer_user_id)
  where referrer_user_id is not null;

comment on table public.school_referral_prizes is
  'School referral €100 brutto prize. Eligible only after mediation+contract+payment; admin approve; NO automatic payout.';
comment on column public.school_referral_prizes.prize_amount_cents is
  'Fixed 10000 = €100.00 brutto.';
comment on column public.school_referral_prizes.status is
  'pending → eligible → approved|rejected; paid_outside records offline payout only.';

-- ---------------------------------------------------------------------------
-- school_referral_audit_log — append-only
-- ---------------------------------------------------------------------------
create table public.school_referral_audit_log (
  id uuid primary key default gen_random_uuid(),
  prize_id uuid
    references public.school_referral_prizes (id) on delete set null,
  school_contact_id uuid
    references public.school_contact_requests (id) on delete set null,
  event_type text not null,
  actor_user_id uuid references auth.users (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint school_referral_audit_event_nonempty
    check (length(trim(event_type)) > 0)
);

create index school_referral_audit_created_idx
  on public.school_referral_audit_log (created_at desc);

create index school_referral_audit_prize_idx
  on public.school_referral_audit_log (prize_id, created_at desc);

comment on table public.school_referral_audit_log is
  'Append-only school referral audit: created, payment_marked, eligible, approved, rejected, paid_outside, …';

-- ---------------------------------------------------------------------------
-- Internal: append audit + refresh eligibility (no payout)
-- ---------------------------------------------------------------------------
create or replace function public._school_referral_audit(
  p_prize_id uuid,
  p_school_contact_id uuid,
  p_event_type text,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.school_referral_audit_log (
    prize_id,
    school_contact_id,
    event_type,
    actor_user_id,
    details
  ) values (
    p_prize_id,
    p_school_contact_id,
    p_event_type,
    auth.uid(),
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

revoke all on function public._school_referral_audit(uuid, uuid, text, jsonb) from public;

create or replace function public._school_referral_refresh_eligibility(
  p_prize_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize public.school_referral_prizes%rowtype;
  v_contact public.school_contact_requests%rowtype;
  v_next text;
begin
  select * into v_prize
  from public.school_referral_prizes
  where id = p_prize_id
  for update;

  if not found then
    return null;
  end if;

  -- Terminal statuses stay put (approve never auto-pays).
  if v_prize.status in ('approved', 'rejected', 'paid_outside') then
    return v_prize.status;
  end if;

  select * into v_contact
  from public.school_contact_requests
  where id = v_prize.school_contact_id;

  if not found then
    return v_prize.status;
  end if;

  -- Successful mediation + contract := vertrag_abgeschlossen.
  -- Payment := payment_confirmed (manual admin flag only).
  if v_contact.status = 'vertrag_abgeschlossen'
     and v_prize.payment_confirmed = true then
    v_next := 'eligible';
  else
    v_next := 'pending';
  end if;

  if v_next <> v_prize.status then
    update public.school_referral_prizes
    set
      status = v_next,
      updated_at = now()
    where id = p_prize_id;

    perform public._school_referral_audit(
      p_prize_id,
      v_prize.school_contact_id,
      case when v_next = 'eligible' then 'became_eligible' else 'became_pending' end,
      jsonb_build_object(
        'contact_status', v_contact.status,
        'payment_confirmed', v_prize.payment_confirmed,
        'from_status', v_prize.status,
        'to_status', v_next
      )
    );
  end if;

  return v_next;
end;
$$;

revoke all on function public._school_referral_refresh_eligibility(uuid) from public;

create or replace function public._school_referral_ensure_for_contact(
  p_contact_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contact public.school_contact_requests%rowtype;
  v_referrer text;
  v_prize_id uuid;
begin
  select * into v_contact
  from public.school_contact_requests
  where id = p_contact_id;

  if not found then
    return null;
  end if;

  v_referrer := nullif(trim(coalesce(v_contact.referrer_note, '')), '');
  if v_referrer is null then
    return null;
  end if;

  select id into v_prize_id
  from public.school_referral_prizes
  where school_contact_id = p_contact_id;

  if v_prize_id is not null then
    perform public._school_referral_refresh_eligibility(v_prize_id);
    return v_prize_id;
  end if;

  insert into public.school_referral_prizes (
    school_contact_id,
    referrer_display,
    referrer_user_id,
    status
  ) values (
    p_contact_id,
    v_referrer,
    v_contact.submitted_by,
    'pending'
  )
  returning id into v_prize_id;

  perform public._school_referral_audit(
    v_prize_id,
    p_contact_id,
    'prize_created',
    jsonb_build_object(
      'referrer_display', v_referrer,
      'prize_amount_cents', 10000,
      'prize_gross', true,
      'auto_payout', false
    )
  );

  perform public._school_referral_refresh_eligibility(v_prize_id);
  return v_prize_id;
end;
$$;

revoke all on function public._school_referral_ensure_for_contact(uuid) from public;

-- ---------------------------------------------------------------------------
-- RLS — admin-only (reuse is_school_contact_admin)
-- ---------------------------------------------------------------------------
alter table public.school_referral_prizes enable row level security;
alter table public.school_referral_prizes force row level security;
alter table public.school_referral_audit_log enable row level security;
alter table public.school_referral_audit_log force row level security;

create policy school_referral_prizes_select_admin
  on public.school_referral_prizes
  for select
  to authenticated
  using (public.is_school_contact_admin());

create policy school_referral_audit_select_admin
  on public.school_referral_audit_log
  for select
  to authenticated
  using (public.is_school_contact_admin());

-- No direct INSERT/UPDATE/DELETE — RPCs only.

revoke all on table public.school_referral_prizes from anon;
revoke all on table public.school_referral_prizes from authenticated;
revoke all on table public.school_referral_audit_log from anon;
revoke all on table public.school_referral_audit_log from authenticated;

grant select on table public.school_referral_prizes to authenticated;
grant select on table public.school_referral_audit_log to authenticated;

-- ---------------------------------------------------------------------------
-- Hook submit_school_contact — create prize when Empfehler present
-- ---------------------------------------------------------------------------
create or replace function public.submit_school_contact(
  p_school_name text,
  p_school_type text,
  p_address text,
  p_website text default null,
  p_contact_name text default null,
  p_phone text default null,
  p_email text default null,
  p_it_admin_name text default null,
  p_it_admin_email text default null,
  p_it_admin_phone text default null,
  p_estimated_users integer default null,
  p_message text default null,
  p_referrer_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_prize_id uuid;
  v_school_name text := trim(coalesce(p_school_name, ''));
  v_school_type text := trim(coalesce(p_school_type, ''));
  v_address text := trim(coalesce(p_address, ''));
  v_website text := nullif(trim(coalesce(p_website, '')), '');
  v_contact_name text := trim(coalesce(p_contact_name, ''));
  v_phone text := trim(coalesce(p_phone, ''));
  v_email text := lower(trim(coalesce(p_email, '')));
  v_it_admin_name text := nullif(trim(coalesce(p_it_admin_name, '')), '');
  v_it_admin_email text := nullif(lower(trim(coalesce(p_it_admin_email, ''))), '');
  v_it_admin_phone text := nullif(trim(coalesce(p_it_admin_phone, '')), '');
  v_message text := nullif(trim(coalesce(p_message, '')), '');
  v_referrer text := nullif(trim(coalesce(p_referrer_note, '')), '');
begin
  if v_school_name = '' or v_school_type = '' or v_address = ''
     or v_contact_name = '' or v_phone = '' or v_email = '' then
    return jsonb_build_object('ok', false, 'reason', 'validation');
  end if;

  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_email');
  end if;

  if v_it_admin_email is not null
     and v_it_admin_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_it_admin_email');
  end if;

  if p_estimated_users is not null and p_estimated_users <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_users');
  end if;

  insert into public.school_contact_requests (
    school_name,
    school_type,
    address,
    website,
    contact_name,
    phone,
    email,
    it_admin_name,
    it_admin_email,
    it_admin_phone,
    estimated_users,
    message,
    referrer_note,
    status,
    submitted_by
  ) values (
    v_school_name,
    v_school_type,
    v_address,
    v_website,
    v_contact_name,
    v_phone,
    v_email,
    v_it_admin_name,
    v_it_admin_email,
    v_it_admin_phone,
    p_estimated_users,
    v_message,
    v_referrer,
    'neu',
    auth.uid()
  )
  returning id into v_id;

  insert into public.school_contact_status_log (
    request_id,
    from_status,
    to_status,
    note,
    changed_by
  ) values (
    v_id,
    null,
    'neu',
    'submitted',
    auth.uid()
  );

  -- School referral prize candidate when Empfehler is set — still NO payout.
  if v_referrer is not null then
    v_prize_id := public._school_referral_ensure_for_contact(v_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'status', 'neu',
    'referral_prize_id', v_prize_id
  );
exception
  when others then
    return jsonb_build_object('ok', false, 'reason', 'insert_failed');
end;
$$;

revoke all on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text
) from public;
grant execute on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text
) to anon;
grant execute on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- Hook update_school_contact_status — refresh prize eligibility
-- ---------------------------------------------------------------------------
create or replace function public.update_school_contact_status(
  p_id uuid,
  p_status text,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.school_contact_requests%rowtype;
  v_status text := lower(trim(coalesce(p_status, '')));
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_prize_id uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  if v_status not in (
    'neu',
    'kontaktiert',
    'in_verhandlung',
    'vertrag_abgeschlossen',
    'abgelehnt'
  ) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_status');
  end if;

  select * into v_row
  from public.school_contact_requests
  where id = p_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  update public.school_contact_requests
  set
    status = v_status,
    status_note = coalesce(v_note, status_note),
    status_changed_at = now(),
    status_changed_by = auth.uid(),
    updated_at = now()
  where id = p_id;

  insert into public.school_contact_status_log (
    request_id,
    from_status,
    to_status,
    note,
    changed_by
  ) values (
    p_id,
    v_row.status,
    v_status,
    v_note,
    auth.uid()
  );

  -- Ensure + refresh referral prize when Empfehler exists.
  v_prize_id := public._school_referral_ensure_for_contact(p_id);

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'from_status', v_row.status,
    'status', v_status,
    'referral_prize_id', v_prize_id
  );
end;
$$;

revoke all on function public.update_school_contact_status(uuid, text, text) from public;
revoke all on function public.update_school_contact_status(uuid, text, text) from anon;
grant execute on function public.update_school_contact_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: list_school_referral_prizes — admin
-- ---------------------------------------------------------------------------
create or replace function public.list_school_referral_prizes()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  -- Backfill prize rows for contacts that already have Empfehler.
  perform public._school_referral_ensure_for_contact(c.id)
  from public.school_contact_requests c
  where nullif(trim(coalesce(c.referrer_note, '')), '') is not null
    and not exists (
      select 1
      from public.school_referral_prizes p
      where p.school_contact_id = c.id
    );

  return jsonb_build_object(
    'ok', true,
    'items', coalesce(
      (
        select jsonb_agg(row_to_json(r)::jsonb order by r.created_at desc)
        from (
          select
            p.id,
            p.school_contact_id,
            p.referrer_display,
            p.referrer_email,
            p.referrer_user_id,
            p.prize_amount_cents,
            p.prize_currency,
            p.prize_gross,
            p.payment_confirmed,
            p.payment_confirmed_at,
            p.payment_confirmed_by,
            p.payment_note,
            p.status,
            p.approved_at,
            p.approved_by,
            p.approval_note,
            p.rejected_at,
            p.rejected_by,
            p.rejection_note,
            p.paid_outside_at,
            p.paid_outside_by,
            p.paid_outside_note,
            p.created_at,
            p.updated_at,
            c.school_name,
            c.status as contact_status,
            c.referrer_note
          from public.school_referral_prizes p
          join public.school_contact_requests c
            on c.id = p.school_contact_id
        ) r
      ),
      '[]'::jsonb
    ),
    'auto_payout', false,
    'prize_amount_cents', 10000,
    'prize_gross', true
  );
end;
$$;

revoke all on function public.list_school_referral_prizes() from public;
revoke all on function public.list_school_referral_prizes() from anon;
grant execute on function public.list_school_referral_prizes() to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: mark_school_referral_payment — admin; never triggers payout
-- ---------------------------------------------------------------------------
create or replace function public.mark_school_referral_payment(
  p_id uuid,
  p_confirmed boolean,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize public.school_referral_prizes%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_status text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select * into v_prize
  from public.school_referral_prizes
  where id = p_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_prize.status in ('approved', 'rejected', 'paid_outside') then
    return jsonb_build_object(
      'ok', false,
      'reason', 'terminal_status',
      'status', v_prize.status
    );
  end if;

  update public.school_referral_prizes
  set
    payment_confirmed = coalesce(p_confirmed, false),
    payment_confirmed_at = case
      when coalesce(p_confirmed, false) then now()
      else null
    end,
    payment_confirmed_by = case
      when coalesce(p_confirmed, false) then auth.uid()
      else null
    end,
    payment_note = coalesce(v_note, payment_note),
    updated_at = now()
  where id = p_id;

  perform public._school_referral_audit(
    p_id,
    v_prize.school_contact_id,
    'payment_marked',
    jsonb_build_object(
      'payment_confirmed', coalesce(p_confirmed, false),
      'note', v_note,
      'auto_payout', false
    )
  );

  v_status := public._school_referral_refresh_eligibility(p_id);

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'payment_confirmed', coalesce(p_confirmed, false),
    'status', v_status,
    'auto_payout', false
  );
end;
$$;

revoke all on function public.mark_school_referral_payment(uuid, boolean, text) from public;
revoke all on function public.mark_school_referral_payment(uuid, boolean, text) from anon;
grant execute on function public.mark_school_referral_payment(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: approve_school_referral_prize — admin only when eligible; NO payout
-- ---------------------------------------------------------------------------
create or replace function public.approve_school_referral_prize(
  p_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize public.school_referral_prizes%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_status text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select * into v_prize
  from public.school_referral_prizes
  where id = p_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_prize.status in ('approved', 'rejected', 'paid_outside') then
    return jsonb_build_object(
      'ok', false,
      'reason', 'terminal_status',
      'status', v_prize.status
    );
  end if;

  -- Recompute gates first (mediation+contract+payment).
  v_status := public._school_referral_refresh_eligibility(p_id);
  select * into v_prize
  from public.school_referral_prizes
  where id = p_id;

  if v_prize.status <> 'eligible' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'not_eligible',
      'status', v_prize.status,
      'payment_confirmed', v_prize.payment_confirmed,
      'auto_payout', false
    );
  end if;

  update public.school_referral_prizes
  set
    status = 'approved',
    approved_at = now(),
    approved_by = auth.uid(),
    approval_note = coalesce(v_note, approval_note),
    updated_at = now()
  where id = p_id;

  perform public._school_referral_audit(
    p_id,
    v_prize.school_contact_id,
    'prize_approved',
    jsonb_build_object(
      'prize_amount_cents', v_prize.prize_amount_cents,
      'prize_gross', true,
      'note', v_note,
      'auto_payout', false,
      'payout', 'manual_outside_only'
    )
  );

  -- Explicitly: NO Stripe transfer, NO wallet credit, NO entitlement grant.
  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'status', 'approved',
    'prize_amount_cents', v_prize.prize_amount_cents,
    'prize_gross', true,
    'auto_payout', false,
    'payout', 'manual_outside_only'
  );
end;
$$;

revoke all on function public.approve_school_referral_prize(uuid, text) from public;
revoke all on function public.approve_school_referral_prize(uuid, text) from anon;
grant execute on function public.approve_school_referral_prize(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: reject_school_referral_prize — admin
-- ---------------------------------------------------------------------------
create or replace function public.reject_school_referral_prize(
  p_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize public.school_referral_prizes%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select * into v_prize
  from public.school_referral_prizes
  where id = p_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_prize.status in ('approved', 'rejected', 'paid_outside') then
    return jsonb_build_object(
      'ok', false,
      'reason', 'terminal_status',
      'status', v_prize.status
    );
  end if;

  update public.school_referral_prizes
  set
    status = 'rejected',
    rejected_at = now(),
    rejected_by = auth.uid(),
    rejection_note = coalesce(v_note, rejection_note),
    updated_at = now()
  where id = p_id;

  perform public._school_referral_audit(
    p_id,
    v_prize.school_contact_id,
    'prize_rejected',
    jsonb_build_object('note', v_note, 'auto_payout', false)
  );

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'status', 'rejected',
    'auto_payout', false
  );
end;
$$;

revoke all on function public.reject_school_referral_prize(uuid, text) from public;
revoke all on function public.reject_school_referral_prize(uuid, text) from anon;
grant execute on function public.reject_school_referral_prize(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: mark_school_referral_paid_outside — record offline payout only
-- ---------------------------------------------------------------------------
create or replace function public.mark_school_referral_paid_outside(
  p_id uuid,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prize public.school_referral_prizes%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  end if;
  if not public.is_school_contact_admin() then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  select * into v_prize
  from public.school_referral_prizes
  where id = p_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if v_prize.status <> 'approved' then
    return jsonb_build_object(
      'ok', false,
      'reason', 'not_approved',
      'status', v_prize.status,
      'auto_payout', false
    );
  end if;

  update public.school_referral_prizes
  set
    status = 'paid_outside',
    paid_outside_at = now(),
    paid_outside_by = auth.uid(),
    paid_outside_note = coalesce(v_note, paid_outside_note),
    updated_at = now()
  where id = p_id;

  perform public._school_referral_audit(
    p_id,
    v_prize.school_contact_id,
    'paid_outside',
    jsonb_build_object(
      'note', v_note,
      'auto_payout', false,
      'payout', 'manual_outside_only'
    )
  );

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'status', 'paid_outside',
    'auto_payout', false,
    'payout', 'manual_outside_only'
  );
end;
$$;

revoke all on function public.mark_school_referral_paid_outside(uuid, text) from public;
revoke all on function public.mark_school_referral_paid_outside(uuid, text) from anon;
grant execute on function public.mark_school_referral_paid_outside(uuid, text) to authenticated;
