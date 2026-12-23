-- Isolated local tests for Paket 2 platform-admin test groups.
-- Never against nordlicht-handels / TrueFuel / production.
-- Covers: role-switched SELECT/RPC checks for anon, authenticated, org owner,
-- and platform_admin; email assignment; personal Ultra with an active org id;
-- has_function_privilege and search_path.

drop table if exists public.admin_test_groups_test_results;
create table public.admin_test_groups_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.admin_test_groups_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.admin_test_groups_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

grant select, insert on table public.admin_test_groups_test_results to anon, authenticated;
grant usage, select on sequence public.admin_test_groups_test_results_seq_seq to anon, authenticated;
grant execute on function public.admin_test_groups_expect(text, boolean, text) to anon, authenticated;

alter table auth.users add column if not exists created_at timestamptz default now();

truncate auth.users cascade;
delete from public.organizations;

insert into auth.users (id, email, created_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test', now() - interval '10 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test', now() - interval '9 days'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'Learner@Example.Test', now() - interval '2 days'),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'other-user@example.test', now() - interval '1 day');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- Org owner (NOT a platform admin)
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('Admin TG Org', 'admin-tg-org');
reset role;

-- Other user gets a separate org so we can prove org-scoped grants do not leak.
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', false);
set role authenticated;
select public.create_organization('Other TG Org', 'other-tg-org');
reset role;

insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local test operator');

-- Privilege + search_path matrix (catalog checks, no role switch needed)
do $$
declare
  v_fn text;
  v_role text;
  v_has boolean;
  v_config text[];
  v_admin_fns text[] := array[
    'public.create_test_group(text, text)',
    'public.assign_test_group_member(uuid, uuid, boolean)',
    'public.assign_test_group_member_by_email(uuid, text, boolean)',
    'public.unassign_test_group_member(uuid, uuid)',
    'public.activate_test_group(uuid)',
    'public.search_platform_users(text, integer)',
    'public.list_admin_test_group_members(uuid)',
    'public.list_test_group_org_roster(uuid)',
    'public.can_manage_test_groups(uuid)'
  ];
  v_locked_fns text[] := array[
    'public._require_platform_admin()',
    'public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone)'
  ];
  v_search_fns text[] := array[
    'public._require_platform_admin()',
    'public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone)',
    'public.can_manage_test_groups(uuid)',
    'public.create_test_group(text, text)',
    'public.assign_test_group_member(uuid, uuid, boolean)',
    'public.assign_test_group_member_by_email(uuid, text, boolean)',
    'public.unassign_test_group_member(uuid, uuid)',
    'public.activate_test_group(uuid)',
    'public.search_platform_users(text, integer)',
    'public.list_admin_test_group_members(uuid)',
    'public.list_test_group_org_roster(uuid)'
  ];
begin
  foreach v_fn in array v_admin_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE');
    perform public.admin_test_groups_expect(
      format('anon_no_execute_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon EXECUTE on %s = %s', v_fn, v_has)
    );
    v_has := has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.admin_test_groups_expect(
      format('authenticated_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('authenticated EXECUTE on %s = %s', v_fn, v_has)
    );
  end loop;

  foreach v_fn in array v_locked_fns loop
    foreach v_role in array array['anon', 'authenticated'] loop
      v_has := has_function_privilege(v_role, v_fn, 'EXECUTE');
      perform public.admin_test_groups_expect(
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
    perform public.admin_test_groups_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;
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
  perform public.admin_test_groups_expect(
    'anon_current_user',
    current_user = 'anon',
    format('current_user=%s', current_user)
  );

  v_denied := false;
  begin
    select count(*) into v_count from public.test_groups;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect(
    'anon_cannot_select_test_groups',
    v_denied,
    format('denied=%s count=%s', v_denied, v_count)
  );

  v_denied := false;
  begin
    select count(*) into v_count from public.test_group_members;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect(
    'anon_cannot_select_test_group_members',
    v_denied,
    format('denied=%s count=%s', v_denied, v_count)
  );

  v_denied := false;
  begin
    perform public.search_platform_users('', 10);
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('anon_cannot_search_users', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.create_test_group('Anon Gruppe', null);
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('anon_cannot_create_group', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.assign_test_group_member_by_email(
      '00000000-0000-0000-0000-000000000001',
      'learner@example.test',
      true
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('anon_cannot_assign_by_email', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.unassign_test_group_member(
      '00000000-0000-0000-0000-000000000001',
      'cccccccc-cccc-cccc-cccc-ccccccccccc1'
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('anon_cannot_unassign', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.activate_test_group('00000000-0000-0000-0000-000000000001');
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('anon_cannot_activate', v_denied, format('denied=%s', v_denied));

  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: normal authenticated (no org, not platform_admin)
-- ---------------------------------------------------------------------------
do $$
declare
  v_denied boolean;
  v_count int;
begin
  perform set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', true);
  set role authenticated;
  perform public.admin_test_groups_expect(
    'authenticated_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );

  select count(*) into v_count from public.test_groups;
  perform public.admin_test_groups_expect(
    'authenticated_cannot_select_test_groups',
    v_count = 0,
    format('visible groups=%s', v_count)
  );

  select count(*) into v_count from public.test_group_members;
  perform public.admin_test_groups_expect(
    'authenticated_cannot_select_foreign_members',
    v_count = 0,
    format('visible members=%s', v_count)
  );

  v_denied := false;
  begin
    perform public.search_platform_users('learner', 10);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('authenticated_cannot_search_users', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.create_test_group('Auth Gruppe', null);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('authenticated_cannot_create_group', v_denied, format('denied=%s', v_denied));

  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: org owner (non-platform-admin)
-- ---------------------------------------------------------------------------
do $$
declare
  v_denied boolean;
  v_count int;
begin
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
  set role authenticated;
  perform public.admin_test_groups_expect(
    'owner_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );

  select count(*) into v_count from public.test_groups;
  perform public.admin_test_groups_expect(
    'owner_cannot_select_test_groups',
    v_count = 0,
    format('visible groups=%s', v_count)
  );

  select count(*) into v_count from public.test_group_members;
  perform public.admin_test_groups_expect(
    'owner_cannot_select_test_group_members',
    v_count = 0,
    format('visible members=%s', v_count)
  );

  v_denied := false;
  begin
    perform public.search_platform_users('learner', 10);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('owner_cannot_search_users', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.create_test_group('Owner Gruppe', null);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('owner_cannot_create_group', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.assign_test_group_member_by_email(
      '00000000-0000-0000-0000-000000000001',
      'learner@example.test',
      true
    );
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('owner_cannot_assign_by_email', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.activate_test_group('00000000-0000-0000-0000-000000000001');
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('owner_cannot_activate', v_denied, format('denied=%s', v_denied));

  reset role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Role: platform_admin happy path
-- ---------------------------------------------------------------------------
do $$
declare
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_group uuid;
  v_denied boolean;
  v_count int;
  v_email text;
  v_org uuid;
  v_result jsonb;
begin
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  set role authenticated;
  perform public.admin_test_groups_expect(
    'admin_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );
  perform public.admin_test_groups_expect(
    'admin_is_platform_admin',
    public.is_platform_admin() is true,
    format('is_platform_admin=%s', public.is_platform_admin())
  );

  v_group := public.create_test_group('Pilot Kohorte', 'admin test');
  perform set_config('fibuflow.test_group_id', v_group::text, false);
  perform public.admin_test_groups_expect(
    'admin_creates_global_group',
    v_group is not null,
    format('group=%s', v_group)
  );

  select organization_id into v_org from public.test_groups where id = v_group;
  perform public.admin_test_groups_expect(
    'created_group_has_null_org',
    v_org is null,
    format('organization_id=%s', v_org)
  );

  select count(*) into v_count from public.test_groups;
  perform public.admin_test_groups_expect(
    'admin_can_select_test_groups',
    v_count >= 1,
    format('visible groups=%s', v_count)
  );

  select count(*) into v_count
  from public.search_platform_users('  LEARNER@example.test  ', 20);
  perform public.admin_test_groups_expect(
    'admin_search_users_case_insensitive',
    v_count = 1,
    format('matches=%s', v_count)
  );

  select s.email into v_email
  from public.search_platform_users('learner', 20) s
  limit 1;
  perform public.admin_test_groups_expect(
    'admin_search_returns_safe_email',
    v_email ilike 'learner@example.test',
    format('email=%s', v_email)
  );

  v_denied := false;
  begin
    perform public.assign_test_group_member_by_email(v_group, '  missing@example.test  ', true);
  exception
    when others then
      v_denied := sqlerrm ilike '%user_not_found%';
  end;
  perform public.admin_test_groups_expect(
    'unknown_email_clean_error',
    v_denied,
    format('denied=%s', v_denied)
  );

  v_result := public.assign_test_group_member_by_email(v_group, '  LEARNER@example.test  ', true);
  perform public.admin_test_groups_expect(
    'admin_assign_by_email_trimmed_ci',
    (v_result->>'ok') = 'true' and (v_result->>'user_id') = v_learner::text,
    format('result=%s', v_result)
  );

  select count(*) into v_count from public.test_group_members;
  perform public.admin_test_groups_expect(
    'admin_can_select_test_group_members',
    v_count = 1,
    format('visible members=%s', v_count)
  );

  select count(*) into v_count
  from public.list_admin_test_group_members(v_group);
  perform public.admin_test_groups_expect(
    'admin_lists_members',
    v_count = 1,
    format('members=%s', v_count)
  );

  perform public.unassign_test_group_member(v_group, v_learner);
  select count(*) into v_count
  from public.test_group_members
  where test_group_id = v_group;
  perform public.admin_test_groups_expect(
    'admin_unassign_member',
    v_count = 0,
    format('members=%s', v_count)
  );

  perform public.assign_test_group_member_by_email(v_group, 'learner@example.test', true);
  v_result := public.activate_test_group(v_group);
  perform public.admin_test_groups_expect(
    'admin_activate_group',
    (v_result->>'ok') = 'true' and (v_result->>'members_granted') = '1',
    format('result=%s', v_result)
  );

  reset role;
end;
$$;

-- Learner gets a personal workspace org AFTER the Ultra grant exists.
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', false);
set role authenticated;
select public.create_organization('Learner Workspace', 'learner-workspace');
reset role;

-- Org-scoped Ultra for another user must not leak to the learner or owner.
insert into public.user_entitlements (
  user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
)
select
  'dddddddd-dddd-dddd-dddd-ddddddddddd1',
  o.id,
  'ultra',
  'manual',
  'other-org-seat',
  now(),
  now() + interval '10 days'
from public.organizations o
where o.slug = 'other-tg-org';

do $$
declare
  v_group uuid := current_setting('fibuflow.test_group_id')::uuid;
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_activated timestamptz;
  v_ends timestamptz;
  v_count int;
  v_plan text;
  v_learner_org uuid;
  v_owner_org uuid;
  v_denied boolean;
begin
  select g.activated_at, g.ultra_ends_at
  into v_activated, v_ends
  from public.test_groups g
  where g.id = v_group;

  perform public.admin_test_groups_expect(
    'ultra_window_is_three_months',
    v_activated is not null
      and v_ends = v_activated + interval '3 months',
    format('activated=%s ends=%s', v_activated, v_ends)
  );

  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_learner
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.plan_id = 'ultra'
    and e.revoked_at is null
    and e.organization_id is null
    and e.ends_at = v_ends;
  perform public.admin_test_groups_expect(
    'learner_gets_personal_ultra_without_org',
    v_count = 1,
    format('grants=%s', v_count)
  );

  select id into v_learner_org from public.organizations where slug = 'learner-workspace';
  select id into v_owner_org from public.organizations where slug = 'admin-tg-org';

  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  perform public.admin_test_groups_expect(
    'learner_current_user',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );

  v_plan := public.get_effective_plan(null);
  perform public.admin_test_groups_expect(
    'learner_effective_plan_ultra_null_org',
    v_plan = 'ultra',
    format('plan=%s', v_plan)
  );

  v_plan := public.get_effective_plan(v_learner_org);
  perform public.admin_test_groups_expect(
    'learner_effective_plan_ultra_with_active_org',
    v_plan = 'ultra',
    format('plan=%s org=%s', v_plan, v_learner_org)
  );

  select count(*) into v_count from public.test_groups;
  perform public.admin_test_groups_expect(
    'learner_cannot_select_test_groups',
    v_count = 0,
    format('visible groups=%s', v_count)
  );

  select count(*) into v_count from public.test_group_members;
  perform public.admin_test_groups_expect(
    'learner_can_select_own_membership',
    v_count = 1,
    format('visible members=%s', v_count)
  );

  v_denied := false;
  begin
    perform public.activate_test_group(v_group);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('learner_cannot_activate', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.assign_test_group_member_by_email(v_group, 'other-user@example.test', true);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('learner_cannot_assign', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.unassign_test_group_member(v_group, v_learner);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect('learner_cannot_unassign', v_denied, format('denied=%s', v_denied));
  reset role;

  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
  set role authenticated;
  perform public.admin_test_groups_expect(
    'owner_current_user_after_setup',
    current_user = 'authenticated',
    format('current_user=%s', current_user)
  );
  v_plan := public.get_effective_plan(v_owner_org);
  perform public.admin_test_groups_expect(
    'owner_does_not_inherit_other_org_ultra',
    v_plan = 'free',
    format('plan=%s', v_plan)
  );

  v_denied := false;
  begin
    perform public.search_platform_users('', 10);
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_test_groups_expect(
    'owner_cannot_search_users_after_setup',
    v_denied,
    format('denied=%s', v_denied)
  );

  select count(*) into v_count from public.test_groups;
  perform public.admin_test_groups_expect(
    'owner_still_cannot_select_groups',
    v_count = 0,
    format('visible groups=%s', v_count)
  );

  select count(*) into v_count from public.test_group_members;
  perform public.admin_test_groups_expect(
    'owner_still_cannot_select_members',
    v_count = 0,
    format('visible members=%s', v_count)
  );
  reset role;
end;
$$;

do $$
declare
  v_failed int;
begin
  select count(*) into v_failed
  from public.admin_test_groups_test_results
  where ok is not true;
  if v_failed > 0 then
    raise exception 'admin_test_groups tests failed: %', (
      select string_agg(case_id || ': ' || detail, '; ')
      from public.admin_test_groups_test_results
      where ok is not true
    );
  end if;
end;
$$;

select case_id, ok, detail
from public.admin_test_groups_test_results
order by seq;
