-- FiBuFlow school contact intake (repo only)
-- Public form → Pages Function (service_role) → secure storage → platform-admin status pipeline.
-- NO full school LMS. Contracts stay manual/outside. No Resend.
-- DO NOT apply to nordlicht-handels without Miguel OK. Never TrueFuel. No secrets.

-- ---------------------------------------------------------------------------
-- platform_admins — dedicated FiBuFlow operators (NOT org owners)
-- ---------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now(),
  note text,
  constraint platform_admins_note_len
    check (note is null or char_length(note) <= 500)
);

comment on table public.platform_admins is
  'Dedicated platform operators. Grant/revoke only via service_role or SQL migrations — never client DML.';

alter table public.platform_admins enable row level security;
alter table public.platform_admins force row level security;

-- Self-read only (so UI can confirm admin). No client writes.
create policy platform_admins_select_self
  on public.platform_admins
  for select
  to authenticated
  using (user_id = auth.uid());

revoke all on table public.platform_admins from anon;
revoke all on table public.platform_admins from authenticated;
grant select on table public.platform_admins to authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_platform_admin() from anon;
grant execute on function public.is_platform_admin() to authenticated;

-- School-contact admin = platform admin (never org owner).
create or replace function public.is_school_contact_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin();
$$;

revoke all on function public.is_school_contact_admin() from public;
revoke all on function public.is_school_contact_admin() from anon;
grant execute on function public.is_school_contact_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- school_contact_requests — intake leads
-- ---------------------------------------------------------------------------
create table public.school_contact_requests (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  school_type text not null,
  address text not null,
  website text,
  contact_name text not null,
  phone text not null,
  email text not null,
  it_admin_name text,
  it_admin_email text,
  it_admin_phone text,
  estimated_users integer,
  message text,
  referrer_note text,
  -- Hashed client IP from Pages Function (never raw IP). Used for rate limits.
  submitter_ip_hash text,
  status text not null default 'neu'
    check (status in (
      'neu',
      'kontaktiert',
      'in_verhandlung',
      'vertrag_abgeschlossen',
      'abgelehnt'
    )),
  status_note text,
  status_changed_at timestamptz,
  status_changed_by uuid references auth.users (id) on delete set null,
  submitted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint school_contact_school_name_nonempty
    check (length(trim(school_name)) > 0),
  constraint school_contact_school_type_nonempty
    check (length(trim(school_type)) > 0),
  constraint school_contact_address_nonempty
    check (length(trim(address)) > 0),
  constraint school_contact_contact_name_nonempty
    check (length(trim(contact_name)) > 0),
  constraint school_contact_phone_nonempty
    check (length(trim(phone)) > 0),
  constraint school_contact_email_format
    check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint school_contact_it_admin_email_format
    check (
      it_admin_email is null
      or length(trim(it_admin_email)) = 0
      or it_admin_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  constraint school_contact_estimated_users_positive
    check (estimated_users is null or estimated_users > 0),
  constraint school_contact_school_name_len
    check (char_length(school_name) <= 200),
  constraint school_contact_school_type_len
    check (char_length(school_type) <= 120),
  constraint school_contact_address_len
    check (char_length(address) <= 500),
  constraint school_contact_website_len
    check (website is null or char_length(website) <= 300),
  constraint school_contact_contact_name_len
    check (char_length(contact_name) <= 160),
  constraint school_contact_phone_len
    check (char_length(phone) <= 60),
  constraint school_contact_email_len
    check (char_length(email) <= 254),
  constraint school_contact_it_admin_name_len
    check (it_admin_name is null or char_length(it_admin_name) <= 160),
  constraint school_contact_it_admin_email_len
    check (it_admin_email is null or char_length(it_admin_email) <= 254),
  constraint school_contact_it_admin_phone_len
    check (it_admin_phone is null or char_length(it_admin_phone) <= 60),
  constraint school_contact_message_len
    check (message is null or char_length(message) <= 4000),
  constraint school_contact_referrer_len
    check (referrer_note is null or char_length(referrer_note) <= 300),
  constraint school_contact_status_note_len
    check (status_note is null or char_length(status_note) <= 1000),
  constraint school_contact_submitter_ip_hash_len
    check (submitter_ip_hash is null or char_length(submitter_ip_hash) <= 128)
);

create index school_contact_requests_status_idx
  on public.school_contact_requests (status, created_at desc);

create index school_contact_requests_created_idx
  on public.school_contact_requests (created_at desc);

create index school_contact_requests_email_idx
  on public.school_contact_requests (lower(email));

create index school_contact_requests_ip_hash_created_idx
  on public.school_contact_requests (submitter_ip_hash, created_at desc)
  where submitter_ip_hash is not null;

comment on table public.school_contact_requests is
  'School contact intake. Submit via service_role RPC only; read via platform-admin RPC/SELECT. No LMS.';
comment on column public.school_contact_requests.submitter_ip_hash is
  'SHA-256 hex of salted CF-Connecting-IP from Pages Function. Never raw IP.';

-- ---------------------------------------------------------------------------
-- school_contact_status_log — append-only status changes
-- ---------------------------------------------------------------------------
create table public.school_contact_status_log (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null
    references public.school_contact_requests (id) on delete cascade,
  from_status text
    check (
      from_status is null
      or from_status in (
        'neu',
        'kontaktiert',
        'in_verhandlung',
        'vertrag_abgeschlossen',
        'abgelehnt'
      )
    ),
  to_status text not null
    check (to_status in (
      'neu',
      'kontaktiert',
      'in_verhandlung',
      'vertrag_abgeschlossen',
      'abgelehnt'
    )),
  note text,
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint school_contact_status_log_note_len
    check (note is null or char_length(note) <= 1000)
);

create index school_contact_status_log_request_idx
  on public.school_contact_status_log (request_id, created_at desc);

comment on table public.school_contact_status_log is
  'Append-only audit of school contact status changes. Writes only via DEFINER RPC.';

-- ---------------------------------------------------------------------------
-- RLS — platform-admin SELECT only; NO UPDATE (status via audited RPC)
-- ---------------------------------------------------------------------------
alter table public.school_contact_requests enable row level security;
alter table public.school_contact_requests force row level security;
alter table public.school_contact_status_log enable row level security;
alter table public.school_contact_status_log force row level security;

create policy school_contact_requests_select_admin
  on public.school_contact_requests
  for select
  to authenticated
  using (public.is_school_contact_admin());

-- Intentionally no UPDATE/INSERT/DELETE policies on requests.

create policy school_contact_status_log_select_admin
  on public.school_contact_status_log
  for select
  to authenticated
  using (public.is_school_contact_admin());

revoke all on table public.school_contact_requests from anon;
revoke all on table public.school_contact_requests from authenticated;
revoke all on table public.school_contact_status_log from anon;
revoke all on table public.school_contact_status_log from authenticated;

-- SELECT only — never GRANT UPDATE (A3).
grant select on table public.school_contact_requests to authenticated;
grant select on table public.school_contact_status_log to authenticated;

-- ---------------------------------------------------------------------------
-- Rate-limit constants (sliding window)
-- ---------------------------------------------------------------------------
create or replace function public.school_contact_ip_rate_limit()
returns integer
language sql
immutable
as $$
  select 5;
$$;

create or replace function public.school_contact_global_rate_limit()
returns integer
language sql
immutable
as $$
  select 100;
$$;

create or replace function public.school_contact_rate_window()
returns interval
language sql
immutable
as $$
  select interval '60 minutes';
$$;

revoke all on function public.school_contact_ip_rate_limit() from public;
revoke all on function public.school_contact_global_rate_limit() from public;
revoke all on function public.school_contact_rate_window() from public;

-- ---------------------------------------------------------------------------
-- RPC: submit_school_contact — service_role ONLY (Pages Function)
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
  p_referrer_note text default null,
  p_submitter_ip_hash text default null,
  p_submitted_by uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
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
  v_ip_hash text := nullif(lower(trim(coalesce(p_submitter_ip_hash, ''))), '');
  v_ip_count integer;
  v_global_count integer;
begin
  if v_school_name = '' or v_school_type = '' or v_address = ''
     or v_contact_name = '' or v_phone = '' or v_email = '' then
    return jsonb_build_object('ok', false, 'reason', 'validation');
  end if;

  if char_length(v_school_name) > 200
     or char_length(v_school_type) > 120
     or char_length(v_address) > 500
     or (v_website is not null and char_length(v_website) > 300)
     or char_length(v_contact_name) > 160
     or char_length(v_phone) > 60
     or char_length(v_email) > 254
     or (v_it_admin_name is not null and char_length(v_it_admin_name) > 160)
     or (v_it_admin_email is not null and char_length(v_it_admin_email) > 254)
     or (v_it_admin_phone is not null and char_length(v_it_admin_phone) > 60)
     or (v_message is not null and char_length(v_message) > 4000)
     or (v_referrer is not null and char_length(v_referrer) > 300)
     or (v_ip_hash is not null and char_length(v_ip_hash) > 128) then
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

  -- Serialize count checks + insert with transaction-scoped advisory locks
  -- (deterministic order: global first, then per-IP — prevents deadlocks).
  perform pg_advisory_xact_lock(hashtextextended('school_contact:global', 0));
  if v_ip_hash is not null then
    perform pg_advisory_xact_lock(
      hashtextextended('school_contact:ip:' || v_ip_hash, 0)
    );
  end if;

  -- Global safety cap (after locks)
  select count(*)::integer into v_global_count
  from public.school_contact_requests r
  where r.created_at > now() - public.school_contact_rate_window();

  if v_global_count >= public.school_contact_global_rate_limit() then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  -- Per-IP sliding window (after locks)
  if v_ip_hash is not null then
    select count(*)::integer into v_ip_count
    from public.school_contact_requests r
    where r.submitter_ip_hash = v_ip_hash
      and r.created_at > now() - public.school_contact_rate_window();

    if v_ip_count >= public.school_contact_ip_rate_limit() then
      return jsonb_build_object('ok', false, 'reason', 'rate_limited');
    end if;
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
    submitter_ip_hash,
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
    v_ip_hash,
    'neu',
    coalesce(p_submitted_by, auth.uid())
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
    coalesce(p_submitted_by, auth.uid())
  );

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'status', 'neu'
  );
exception
  when others then
    return jsonb_build_object('ok', false, 'reason', 'insert_failed');
end;
$$;

-- Revoke from public/anon/authenticated — grant ONLY service_role (A4).
revoke all on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid
) from public;
revoke all on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid
) from anon;
revoke all on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid
) from authenticated;
grant execute on function public.submit_school_contact(
  text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid
) to service_role;

-- ---------------------------------------------------------------------------
-- RPC: list_school_contacts — platform admin only
-- ---------------------------------------------------------------------------
create or replace function public.list_school_contacts()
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

  return jsonb_build_object(
    'ok', true,
    'items', coalesce(
      (
        select jsonb_agg(row_to_json(r)::jsonb order by r.created_at desc)
        from (
          select
            id,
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
            status_note,
            status_changed_at,
            status_changed_by,
            submitted_by,
            created_at,
            updated_at
          from public.school_contact_requests
        ) r
      ),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.list_school_contacts() from public;
revoke all on function public.list_school_contacts() from anon;
grant execute on function public.list_school_contacts() to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: update_school_contact_status — platform admin only; audited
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

  if v_note is not null and char_length(v_note) > 1000 then
    return jsonb_build_object('ok', false, 'reason', 'validation');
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

  return jsonb_build_object(
    'ok', true,
    'id', p_id,
    'from_status', v_row.status,
    'status', v_status
  );
end;
$$;

revoke all on function public.update_school_contact_status(uuid, text, text) from public;
revoke all on function public.update_school_contact_status(uuid, text, text) from anon;
grant execute on function public.update_school_contact_status(uuid, text, text) to authenticated;
