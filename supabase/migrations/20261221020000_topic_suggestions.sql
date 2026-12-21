-- FiBuFlow Paket 5: learner topic suggestions ("Thema vorschlagen").
-- Repo only. DO NOT apply to nordlicht-handels without Miguel's explicit OK.
-- Never TrueFuel. No secrets. Idempotent.
--
-- Submissions go through SECURITY DEFINER RPCs. Direct client INSERT/UPDATE/DELETE
-- is revoked. Users read only their own rows; platform_admin reads/updates all.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table if not exists public.topic_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  title text not null,
  description text not null,
  target_level text,
  status text not null default 'new',
  triage_notes text,
  duplicate_of text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_category_allowed;
alter table public.topic_suggestions
  add constraint topic_suggestions_category_allowed
  check (category in (
    'buchungssaetze',
    'abschluss',
    'kennzahlen',
    'lernzettel',
    'sonstiges'
  ));

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_title_trimmed_len;
alter table public.topic_suggestions
  add constraint topic_suggestions_title_trimmed_len
  check (
    title = trim(title)
    and char_length(title) between 4 and 120
  );

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_description_trimmed_len;
alter table public.topic_suggestions
  add constraint topic_suggestions_description_trimmed_len
  check (
    description = trim(description)
    and char_length(description) between 10 and 1500
  );

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_target_level_allowed;
alter table public.topic_suggestions
  add constraint topic_suggestions_target_level_allowed
  check (
    target_level is null
    or target_level in ('einstieg', 'mittel', 'fortgeschritten')
  );

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_status_allowed;
alter table public.topic_suggestions
  add constraint topic_suggestions_status_allowed
  check (status in (
    'new',
    'triaged',
    'duplicate',
    'planned',
    'shipped',
    'declined'
  ));

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_triage_notes_len;
alter table public.topic_suggestions
  add constraint topic_suggestions_triage_notes_len
  check (
    triage_notes is null
    or (
      triage_notes = trim(triage_notes)
      and char_length(triage_notes) between 1 and 2000
    )
  );

alter table public.topic_suggestions
  drop constraint if exists topic_suggestions_duplicate_of_len;
alter table public.topic_suggestions
  add constraint topic_suggestions_duplicate_of_len
  check (
    duplicate_of is null
    or (
      duplicate_of = trim(duplicate_of)
      and char_length(duplicate_of) between 1 and 120
    )
  );

create index if not exists topic_suggestions_user_created_idx
  on public.topic_suggestions (user_id, created_at desc);

create index if not exists topic_suggestions_status_created_idx
  on public.topic_suggestions (status, created_at desc);

comment on table public.topic_suggestions is
  'Learner topic wishes. Inserts only via submit_topic_suggestion. Users read own rows; platform_admin triages.';
comment on column public.topic_suggestions.duplicate_of is
  'Optional existing theme, Lernzettel, Abschluss or Kennzahlen slug when status=duplicate.';
comment on column public.topic_suggestions.triage_notes is
  'Admin/bot triage notes. Never writable by the submitting learner.';

create or replace function public._topic_suggestions_touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists topic_suggestions_touch_updated_at on public.topic_suggestions;
create trigger topic_suggestions_touch_updated_at
  before update on public.topic_suggestions
  for each row
  execute function public._topic_suggestions_touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS + privileges
-- ---------------------------------------------------------------------------
alter table public.topic_suggestions enable row level security;
alter table public.topic_suggestions force row level security;

drop policy if exists topic_suggestions_select_own on public.topic_suggestions;
drop policy if exists topic_suggestions_select_platform_admin on public.topic_suggestions;
drop policy if exists topic_suggestions_update_platform_admin on public.topic_suggestions;

create policy topic_suggestions_select_own
  on public.topic_suggestions
  for select
  to authenticated
  using (user_id = auth.uid());

create policy topic_suggestions_select_platform_admin
  on public.topic_suggestions
  for select
  to authenticated
  using (public.is_platform_admin());

-- Admin may update triage fields if a future grant is added; current writes stay RPC-only.
create policy topic_suggestions_update_platform_admin
  on public.topic_suggestions
  for update
  to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

revoke all on table public.topic_suggestions from public, anon, authenticated;
grant select on table public.topic_suggestions to authenticated;

-- ---------------------------------------------------------------------------
-- Rate-limit helpers (internal)
-- ---------------------------------------------------------------------------
create or replace function public.topic_suggestion_daily_limit()
returns integer
language sql
immutable
set search_path = public, pg_temp
as $$
  select 5;
$$;

create or replace function public.topic_suggestion_cooldown()
returns interval
language sql
immutable
set search_path = public, pg_temp
as $$
  select interval '60 seconds';
$$;

revoke all on function public.topic_suggestion_daily_limit() from public, anon, authenticated;
revoke all on function public.topic_suggestion_cooldown() from public, anon, authenticated;
revoke all on function public._topic_suggestions_touch_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Learner submit RPC
-- ---------------------------------------------------------------------------
create or replace function public.submit_topic_suggestion(
  p_category text,
  p_title text,
  p_description text,
  p_target_level text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_category text := lower(trim(coalesce(p_category, '')));
  v_title text := trim(coalesce(p_title, ''));
  v_description text := trim(coalesce(p_description, ''));
  v_level text := nullif(lower(trim(coalesce(p_target_level, ''))), '');
  v_last timestamptz;
  v_day_count integer;
  v_id uuid;
  v_created timestamptz;
begin
  if v_uid is null then
    raise exception 'Bitte anmelden, um ein Thema vorzuschlagen. (not_authenticated)'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('topic_suggestion:' || v_uid::text));

  if v_category not in (
    'buchungssaetze', 'abschluss', 'kennzahlen', 'lernzettel', 'sonstiges'
  ) then
    raise exception 'Bitte einen gültigen Bereich wählen. (invalid_category)'
      using errcode = '22023';
  end if;

  if char_length(v_title) < 4 or char_length(v_title) > 120 then
    raise exception 'Der Titel braucht 4 bis 120 Zeichen. (invalid_title)'
      using errcode = '22023';
  end if;

  if char_length(v_description) < 10 or char_length(v_description) > 1500 then
    raise exception 'Die Beschreibung braucht 10 bis 1500 Zeichen. (invalid_description)'
      using errcode = '22023';
  end if;

  if v_level is not null
     and v_level not in ('einstieg', 'mittel', 'fortgeschritten') then
    raise exception 'Bitte einen gültigen Schwierigkeitsgrad wählen. (invalid_target_level)'
      using errcode = '22023';
  end if;

  select s.created_at
  into v_last
  from public.topic_suggestions s
  where s.user_id = v_uid
  order by s.created_at desc
  limit 1;

  if v_last is not null and v_last > now() - public.topic_suggestion_cooldown() then
    raise exception 'Bitte warte einen Moment: höchstens ein Vorschlag pro Minute. (topic_suggestion_cooldown)'
      using errcode = 'P0001';
  end if;

  select count(*)
  into v_day_count
  from public.topic_suggestions s
  where s.user_id = v_uid
    and s.created_at > now() - interval '24 hours';

  if v_day_count >= public.topic_suggestion_daily_limit() then
    raise exception 'Du hast in den letzten 24 Stunden bereits 5 Themen vorgeschlagen. (topic_suggestion_daily_limit)'
      using errcode = 'P0001';
  end if;

  insert into public.topic_suggestions (
    user_id, category, title, description, target_level
  ) values (
    v_uid, v_category, v_title, v_description, v_level
  )
  returning id, created_at into v_id, v_created;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'status', 'new',
    'created_at', v_created
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin triage RPCs
-- ---------------------------------------------------------------------------
create or replace function public.list_topic_suggestions(
  p_status text default null
)
returns table (
  id uuid,
  user_id uuid,
  category text,
  title text,
  description text,
  target_level text,
  status text,
  triage_notes text,
  duplicate_of text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text := nullif(lower(trim(coalesce(p_status, ''))), '');
begin
  perform public._require_platform_admin();

  if v_status is not null
     and v_status not in (
       'new', 'triaged', 'duplicate', 'planned', 'shipped', 'declined'
     ) then
    raise exception 'Ungültiger Statusfilter. (invalid_status)'
      using errcode = '22023';
  end if;

  return query
  select
    s.id,
    s.user_id,
    s.category,
    s.title,
    s.description,
    s.target_level,
    s.status,
    s.triage_notes,
    s.duplicate_of,
    s.created_at,
    s.updated_at
  from public.topic_suggestions s
  where v_status is null or s.status = v_status
  order by s.created_at desc, s.id;
end;
$$;

create or replace function public.update_topic_suggestion_triage(
  p_id uuid,
  p_status text,
  p_triage_notes text default null,
  p_duplicate_of text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text := lower(trim(coalesce(p_status, '')));
  v_notes text := nullif(trim(coalesce(p_triage_notes, '')), '');
  v_dup text := nullif(trim(coalesce(p_duplicate_of, '')), '');
  v_row public.topic_suggestions%rowtype;
begin
  perform public._require_platform_admin();

  if p_id is null then
    raise exception 'Vorschlag fehlt. (invalid_args)'
      using errcode = '22023';
  end if;

  if v_status not in (
    'new', 'triaged', 'duplicate', 'planned', 'shipped', 'declined'
  ) then
    raise exception 'Ungültiger Status. (invalid_status)'
      using errcode = '22023';
  end if;

  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception 'Die Triage-Notiz ist zu lang. (invalid_triage_notes)'
      using errcode = '22023';
  end if;

  if v_dup is not null and char_length(v_dup) > 120 then
    raise exception 'Der Duplikat-Verweis ist zu lang. (invalid_duplicate_of)'
      using errcode = '22023';
  end if;

  update public.topic_suggestions s
  set
    status = v_status,
    triage_notes = v_notes,
    duplicate_of = v_dup,
    updated_at = now()
  where s.id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Vorschlag nicht gefunden. (not_found)'
      using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'status', v_row.status,
    'triage_notes', v_row.triage_notes,
    'duplicate_of', v_row.duplicate_of,
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke all on function public.submit_topic_suggestion(text, text, text, text) from public, anon, authenticated;
revoke all on function public.list_topic_suggestions(text) from public, anon, authenticated;
revoke all on function public.update_topic_suggestion_triage(uuid, text, text, text) from public, anon, authenticated;

grant execute on function public.submit_topic_suggestion(text, text, text, text) to authenticated;
grant execute on function public.list_topic_suggestions(text) to authenticated;
grant execute on function public.update_topic_suggestion_triage(uuid, text, text, text) to authenticated;

comment on function public.submit_topic_suggestion(text, text, text, text) is
  'Authenticated learner: submit a topic wish. Rate-limited to 1/60s and 5/24h.';
comment on function public.list_topic_suggestions(text) is
  'platform_admin: list topic suggestions, optional status filter.';
comment on function public.update_topic_suggestion_triage(uuid, text, text, text) is
  'platform_admin: set status, triage notes and optional duplicate slug.';
