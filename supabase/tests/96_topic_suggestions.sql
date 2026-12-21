-- Isolated local tests for Paket 5 topic suggestions.
-- Never against nordlicht-handels / TrueFuel / production.
-- Covers: privilege matrix, SET ROLE / current_user, RLS isolation,
-- learner submit + rate limits, admin list/triage, no learner status writes.

drop table if exists public.topic_suggestions_test_results;
create table public.topic_suggestions_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.topic_suggestions_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.topic_suggestions_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

grant select, insert on table public.topic_suggestions_test_results to anon, authenticated;
grant usage, select on sequence public.topic_suggestions_test_results_seq_seq to anon, authenticated;
grant execute on function public.topic_suggestions_expect(text, boolean, text) to anon, authenticated;

alter table auth.users add column if not exists created_at timestamptz default now();

truncate auth.users cascade;
delete from public.organizations;
delete from public.topic_suggestions;

insert into auth.users (id, email, created_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test', now() - interval '10 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test', now() - interval '9 days'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'learner@example.test', now() - interval '2 days'),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'other-user@example.test', now() - interval '1 day');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('Topic Org', 'topic-org');
reset role;

insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local topic operator')
on conflict (user_id) do nothing;

-- Privilege + search_path matrix
do $$
declare
  v_fn text;
  v_role text;
  v_has boolean;
  v_config text[];
  v_public_fns text[] := array[
    'public.submit_topic_suggestion(text, text, text, text)',
    'public.list_topic_suggestions(text)',
    'public.update_topic_suggestion_triage(uuid, text, text, text)'
  ];
  v_locked_fns text[] := array[
    'public.topic_suggestion_daily_limit()',
    'public.topic_suggestion_cooldown()',
    'public._topic_suggestions_touch_updated_at()'
  ];
  v_search_fns text[] := array[
    'public.submit_topic_suggestion(text, text, text, text)',
    'public.list_topic_suggestions(text)',
    'public.update_topic_suggestion_triage(uuid, text, text, text)',
    'public.topic_suggestion_daily_limit()',
    'public.topic_suggestion_cooldown()',
    'public._topic_suggestions_touch_updated_at()'
  ];
begin
  foreach v_fn in array v_public_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE');
    perform public.topic_suggestions_expect(
      format('anon_no_execute_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon EXECUTE on %s = %s', v_fn, v_has)
    );
    v_has := has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.topic_suggestions_expect(
      format('authenticated_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('authenticated EXECUTE on %s = %s', v_fn, v_has)
    );
  end loop;

  foreach v_fn in array v_locked_fns loop
    foreach v_role in array array['anon', 'authenticated'] loop
      v_has := has_function_privilege(v_role, v_fn, 'EXECUTE');
      perform public.topic_suggestions_expect(
        format('%s_no_execute_%s', v_role, replace(v_fn, 'public.', '')),
        v_has is not true,
        format('%s EXECUTE on %s = %s', v_role, v_fn, v_has)
      );
    end loop;
  end loop;

  foreach v_fn in array v_search_fns loop
    select p.proconfig into v_config
    from pg_proc p
    where p.oid = v_fn::regprocedure;
    perform public.topic_suggestions_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;

  perform public.topic_suggestions_expect(
    'anon_no_table_select',
    has_table_privilege('anon', 'public.topic_suggestions', 'SELECT') is not true,
    'anon SELECT on topic_suggestions'
  );
  perform public.topic_suggestions_expect(
    'authenticated_table_select',
    has_table_privilege('authenticated', 'public.topic_suggestions', 'SELECT') is true,
    'authenticated SELECT on topic_suggestions'
  );
  perform public.topic_suggestions_expect(
    'authenticated_no_table_insert',
    has_table_privilege('authenticated', 'public.topic_suggestions', 'INSERT') is not true,
    'authenticated INSERT on topic_suggestions'
  );
  perform public.topic_suggestions_expect(
    'authenticated_no_table_update',
    has_table_privilege('authenticated', 'public.topic_suggestions', 'UPDATE') is not true,
    'authenticated UPDATE on topic_suggestions'
  );
  perform public.topic_suggestions_expect(
    'authenticated_no_table_delete',
    has_table_privilege('authenticated', 'public.topic_suggestions', 'DELETE') is not true,
    'authenticated DELETE on topic_suggestions'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: anon
-- ---------------------------------------------------------------------------
do $$
declare
  v_denied boolean;
  v_count int;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  set role anon;
  perform public.topic_suggestions_expect(
    'anon_current_user',
    current_user = 'anon',
    format('current_user=%s', current_user)
  );

  v_denied := false;
  begin
    select count(*) into v_count from public.topic_suggestions;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'anon_cannot_select_topic_suggestions',
    v_denied,
    format('denied=%s count=%s', v_denied, v_count)
  );

  v_denied := false;
  begin
    insert into public.topic_suggestions (user_id, category, title, description)
    values (
      'cccccccc-cccc-cccc-cccc-ccccccccccc1',
      'sonstiges',
      'Anon Titel xx',
      'Anon Beschreibung lang genug'
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'anon_cannot_insert_topic_suggestions',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.submit_topic_suggestion(
      'buchungssaetze',
      'Anon Vorschlag',
      'Anon darf das Formular nicht absenden.',
      null
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'anon_cannot_submit',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.list_topic_suggestions(null);
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'anon_cannot_list',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.update_topic_suggestion_triage(
      '00000000-0000-0000-0000-000000000001',
      'triaged',
      null,
      null
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'anon_cannot_triage',
    v_denied,
    format('denied=%s', v_denied)
  );

  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: regular authenticated learner
-- ---------------------------------------------------------------------------
do $$
declare
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_other uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  v_denied boolean;
  v_count int;
  v_result jsonb;
  v_id uuid;
  v_status text;
  v_title text;
begin
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  perform public.topic_suggestions_expect(
    'learner_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );

  v_result := public.submit_topic_suggestion(
    '  Buchungssaetze  ',
    '  Rückstellungen bilden  ',
    '  Ich möchte Rückstellungen bilden und auflösen üben.  ',
    '  Mittel  '
  );
  v_id := (v_result->>'id')::uuid;
  perform public.topic_suggestions_expect(
    'learner_can_submit',
    v_result->>'ok' = 'true' and v_id is not null and v_result->>'status' = 'new',
    format('submit=%s', v_result)
  );

  select count(*) into v_count from public.topic_suggestions;
  perform public.topic_suggestions_expect(
    'learner_sees_own_row',
    v_count = 1,
    format('visible=%s', v_count)
  );

  select s.status, s.title into v_status, v_title
  from public.topic_suggestions s
  where s.id = v_id;
  perform public.topic_suggestions_expect(
    'learner_submit_trims_and_defaults',
    v_status = 'new' and v_title = 'Rückstellungen bilden',
    format('status=%s title=%s', v_status, v_title)
  );

  v_denied := false;
  begin
    perform public.submit_topic_suggestion(
      'lernzettel',
      'Zweiter Wunsch',
      'Direkt danach noch ein zweiter Vorschlag.',
      null
    );
  exception
    when others then
      v_denied := sqlerrm ilike '%topic_suggestion_cooldown%'
        or sqlerrm ilike '%pro Minute%';
  end;
  perform public.topic_suggestions_expect(
    'learner_hits_cooldown',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.submit_topic_suggestion(
      'not-a-category',
      'Ungültig hier',
      'Diese Kategorie darf nicht gespeichert werden.',
      null
    );
  exception
    when others then
      v_denied := sqlerrm ilike '%invalid_category%';
  end;
  perform public.topic_suggestions_expect(
    'learner_invalid_category_rejected',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    insert into public.topic_suggestions (user_id, category, title, description)
    values (v_learner, 'sonstiges', 'Direkt Insert xx', 'Direkter Insert darf nicht gehen.');
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'learner_cannot_direct_insert',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    update public.topic_suggestions
    set status = 'shipped', triage_notes = 'hack'
    where id = v_id;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'learner_cannot_update_status',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.list_topic_suggestions(null);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%'
        or sqlerrm ilike '%platform_admin%'
        or sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'learner_cannot_list_admin',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_denied := false;
  begin
    perform public.update_topic_suggestion_triage(v_id, 'planned', 'nope', null);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%'
        or sqlerrm ilike '%platform_admin%'
        or sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'learner_cannot_triage',
    v_denied,
    format('denied=%s', v_denied)
  );

  reset role;

  -- Other learner submits after cooldown window of first user is irrelevant.
  perform set_config('request.jwt.claim.sub', v_other::text, true);
  set role authenticated;
  perform public.topic_suggestions_expect(
    'other_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );
  perform public.submit_topic_suggestion(
    'kennzahlen',
    'Liquidität 2. Grades',
    'Bitte eine Aufgabe zur Liquidität zweiten Grades.',
    'einstieg'
  );
  select count(*) into v_count from public.topic_suggestions;
  perform public.topic_suggestions_expect(
    'other_sees_only_own',
    v_count = 1,
    format('visible=%s', v_count)
  );
  reset role;
end;
$$;

-- Daily limit: backdate existing learner rows, then fill to 5 and reject the 6th.
update public.topic_suggestions
set created_at = now() - interval '2 minutes'
where user_id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';

do $$
declare
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_i int;
  v_denied boolean;
  v_count int;
begin
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;

  for v_i in 2..5 loop
    perform public.submit_topic_suggestion(
      'sonstiges',
      format('Tageslimit Wunsch %s', v_i),
      format('Beschreibung für den Vorschlag Nummer %s im Tageslimit.', v_i),
      null
    );
    reset role;
    update public.topic_suggestions
    set created_at = now() - interval '2 minutes'
    where user_id = v_learner
      and created_at > now() - interval '30 seconds';
    set role authenticated;
    perform set_config('request.jwt.claim.sub', v_learner::text, true);
  end loop;

  select count(*) into v_count
  from public.topic_suggestions
  where user_id = v_learner;
  perform public.topic_suggestions_expect(
    'learner_daily_count_five',
    v_count = 5,
    format('own=%s', v_count)
  );

  v_denied := false;
  begin
    perform public.submit_topic_suggestion(
      'sonstiges',
      'Sechster Wunsch xx',
      'Dieser sechste Vorschlag muss am Tageslimit scheitern.',
      null
    );
  exception
    when others then
      v_denied := sqlerrm ilike '%topic_suggestion_daily_limit%'
        or sqlerrm ilike '%5 Themen%';
  end;
  perform public.topic_suggestions_expect(
    'learner_hits_daily_limit',
    v_denied,
    format('denied=%s', v_denied)
  );

  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: org owner is not platform_admin
-- ---------------------------------------------------------------------------
do $$
declare
  v_denied boolean;
  v_count int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
  set role authenticated;
  perform public.topic_suggestions_expect(
    'owner_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );

  select count(*) into v_count from public.topic_suggestions;
  perform public.topic_suggestions_expect(
    'owner_cannot_see_foreign_rows',
    v_count = 0,
    format('visible=%s', v_count)
  );

  v_denied := false;
  begin
    perform public.list_topic_suggestions(null);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%'
        or sqlerrm ilike '%platform_admin%'
        or sqlstate = '42501';
  end;
  perform public.topic_suggestions_expect(
    'owner_cannot_list_admin',
    v_denied,
    format('denied=%s', v_denied)
  );
  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: platform_admin
-- ---------------------------------------------------------------------------
do $$
declare
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_count int;
  v_id uuid;
  v_result jsonb;
  v_status text;
  v_notes text;
  v_dup text;
begin
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  set role authenticated;
  perform public.topic_suggestions_expect(
    'admin_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );
  perform public.topic_suggestions_expect(
    'admin_is_platform_admin',
    public.is_platform_admin() is true,
    format('is_platform_admin=%s', public.is_platform_admin())
  );

  select count(*) into v_count from public.topic_suggestions;
  perform public.topic_suggestions_expect(
    'admin_sees_all_rows',
    v_count >= 6,
    format('visible=%s', v_count)
  );

  select count(*) into v_count from public.list_topic_suggestions(null);
  perform public.topic_suggestions_expect(
    'admin_lists_all',
    v_count >= 6,
    format('listed=%s', v_count)
  );

  select count(*) into v_count from public.list_topic_suggestions('new');
  perform public.topic_suggestions_expect(
    'admin_lists_new',
    v_count >= 6,
    format('listed_new=%s', v_count)
  );

  select s.id into v_id
  from public.topic_suggestions s
  where s.user_id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1'
  order by s.created_at
  limit 1;

  v_result := public.update_topic_suggestion_triage(
    v_id,
    'duplicate',
    '  Schon als Lernzettel vorhanden.  ',
    '  abschreibung-rueckstellung  '
  );
  perform public.topic_suggestions_expect(
    'admin_can_triage',
    v_result->>'ok' = 'true' and v_result->>'status' = 'duplicate',
    format('triage=%s', v_result)
  );

  select s.status, s.triage_notes, s.duplicate_of
  into v_status, v_notes, v_dup
  from public.topic_suggestions s
  where s.id = v_id;
  perform public.topic_suggestions_expect(
    'admin_triage_persisted',
    v_status = 'duplicate'
      and v_notes = 'Schon als Lernzettel vorhanden.'
      and v_dup = 'abschreibung-rueckstellung',
    format('status=%s notes=%s dup=%s', v_status, v_notes, v_dup)
  );

  reset role;
end;
$$;

do $$
declare
  v_failed int;
begin
  select count(*) into v_failed
  from public.topic_suggestions_test_results
  where ok is not true;
  if v_failed > 0 then
    raise exception 'topic_suggestions tests failed: %', (
      select string_agg(case_id || ': ' || detail, '; ')
      from public.topic_suggestions_test_results
      where ok is not true
    );
  end if;
end;
$$;

select case_id, ok, detail
from public.topic_suggestions_test_results
order by seq;
