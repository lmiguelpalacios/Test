-- Isolated local tests for individual Ultra unlock + per-member group Ultra.
-- Never against nordlicht-handels / TrueFuel / production.

drop table if exists public.admin_ultra_unlock_test_results;
create table public.admin_ultra_unlock_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.admin_ultra_unlock_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.admin_ultra_unlock_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

grant select, insert on table public.admin_ultra_unlock_test_results to anon, authenticated;
grant usage, select on sequence public.admin_ultra_unlock_test_results_seq_seq to anon, authenticated;
grant execute on function public.admin_ultra_unlock_expect(text, boolean, text) to anon, authenticated;

alter table auth.users add column if not exists created_at timestamptz default now();

truncate auth.users cascade;
delete from public.organizations;

insert into auth.users (id, email, created_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test', now() - interval '10 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test', now() - interval '9 days'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'Learner@Example.Test', now() - interval '2 days'),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'other-user@example.test', now() - interval '1 day'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', 'peer@example.test', now() - interval '1 day');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('Ultra Org', 'ultra-org');
reset role;

insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local test operator');

-- Privilege + old overload dropped
do $$
declare
  v_fn text;
  v_has boolean;
  v_config text[];
  v_admin_fns text[] := array[
    'public.grant_admin_ultra(uuid)',
    'public.grant_admin_ultra_by_email(text)',
    'public.revoke_admin_ultra(uuid)',
    'public.list_admin_ultra_grants()',
    'public.assign_test_group_member(uuid, uuid, boolean)',
    'public.assign_test_group_member_by_email(uuid, text, boolean)',
    'public.set_test_group_member_ultra(uuid, uuid, boolean)'
  ];
  v_locked_fns text[] := array[
    'public._admin_ultra_lock(uuid)',
    'public._grant_admin_ultra(uuid, uuid)',
    'public._revoke_admin_ultra(uuid)',
    'public._revoke_test_group_ultra(uuid, uuid)'
  ];
begin
  perform public.admin_ultra_unlock_expect(
    'old_assign_member_overload_dropped',
    to_regprocedure('public.assign_test_group_member(uuid, uuid)') is null,
    'old assign_test_group_member(uuid, uuid) still present'
  );
  perform public.admin_ultra_unlock_expect(
    'old_assign_email_overload_dropped',
    to_regprocedure('public.assign_test_group_member_by_email(uuid, text)') is null,
    'old assign_test_group_member_by_email(uuid, text) still present'
  );

  foreach v_fn in array v_admin_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE');
    perform public.admin_ultra_unlock_expect(
      format('anon_no_execute_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon EXECUTE on %s = %s', v_fn, v_has)
    );
    v_has := has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.admin_ultra_unlock_expect(
      format('authenticated_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('authenticated EXECUTE on %s = %s', v_fn, v_has)
    );
    select p.proconfig into v_config
    from pg_proc p
    where p.oid = v_fn::regprocedure;
    perform public.admin_ultra_unlock_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;

  foreach v_fn in array v_locked_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE')
      or has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.admin_ultra_unlock_expect(
      format('locked_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon/authenticated EXECUTE on %s', v_fn)
    );
  end loop;
end;
$$;

-- Role denials
do $$
declare
  v_denied boolean;
begin
  perform set_config('request.jwt.claim.sub', '', true);
  set role anon;
  v_denied := false;
  begin
    perform public.grant_admin_ultra('cccccccc-cccc-cccc-cccc-ccccccccccc1');
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.admin_ultra_unlock_expect('anon_cannot_grant_admin_ultra', v_denied, format('denied=%s', v_denied));
  reset role;

  perform set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', true);
  set role authenticated;
  v_denied := false;
  begin
    perform public.grant_admin_ultra_by_email('learner@example.test');
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_ultra_unlock_expect('authenticated_cannot_grant_admin_ultra', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.list_admin_ultra_grants();
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_ultra_unlock_expect('authenticated_cannot_list_admin_ultra', v_denied, format('denied=%s', v_denied));
  reset role;

  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
  set role authenticated;
  v_denied := false;
  begin
    perform public.grant_admin_ultra('cccccccc-cccc-cccc-cccc-ccccccccccc1');
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_ultra_unlock_expect('owner_cannot_grant_admin_ultra', v_denied, format('denied=%s', v_denied));

  v_denied := false;
  begin
    perform public.set_test_group_member_ultra(
      '00000000-0000-0000-0000-000000000001',
      'cccccccc-cccc-cccc-cccc-ccccccccccc1',
      true
    );
  exception
    when others then
      v_denied := sqlerrm ilike '%forbidden%' or sqlstate = '42501';
  end;
  perform public.admin_ultra_unlock_expect('owner_cannot_toggle_member_ultra', v_denied, format('denied=%s', v_denied));
  reset role;
end;
$$;

-- Happy path: individual unlock, mixed group, source independence
do $$
declare
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_peer uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1';
  v_other uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  v_group uuid;
  v_result jsonb;
  v_denied boolean;
  v_count int;
  v_ends timestamptz;
  v_ends2 timestamptz;
  v_starts timestamptz;
  v_status text;
  v_email text;
  v_plan text;
  v_grant_ultra boolean;
  v_activated timestamptz;
begin
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  set role authenticated;

  v_denied := false;
  begin
    perform public.grant_admin_ultra_by_email('  missing@example.test  ');
  exception
    when others then
      v_denied := sqlerrm ilike '%user_not_found%';
  end;
  perform public.admin_ultra_unlock_expect('unknown_email_individual_grant', v_denied, format('denied=%s', v_denied));

  v_result := public.grant_admin_ultra_by_email('  LEARNER@example.test  ');
  perform public.admin_ultra_unlock_expect(
    'individual_grant_by_email',
    (v_result->>'ok') = 'true' and (v_result->>'already_active') = 'false'
      and (v_result->>'source') = 'admin_grant',
    format('result=%s', v_result)
  );

  v_ends := (v_result->>'ends_at')::timestamptz;
  v_result := public.grant_admin_ultra(v_learner);
  v_ends2 := (v_result->>'ends_at')::timestamptz;
  perform public.admin_ultra_unlock_expect(
    'individual_double_grant_idempotent',
    (v_result->>'already_active') = 'true' and v_ends2 = v_ends,
    format('first_ends=%s second=%s', v_ends, v_result)
  );

  reset role;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_learner
    and e.source = 'admin_grant'
    and e.plan_id = 'ultra'
    and e.revoked_at is null
    and e.organization_id is null;
  perform public.admin_ultra_unlock_expect(
    'individual_one_active_row',
    v_count = 1,
    format('rows=%s', v_count)
  );
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  select count(*) into v_count from public.list_admin_ultra_grants();
  perform public.admin_ultra_unlock_expect(
    'list_individual_grants',
    v_count = 1,
    format('listed=%s', v_count)
  );

  select l.email, l.status into v_email, v_status
  from public.list_admin_ultra_grants() l
  where l.user_id = v_learner;
  perform public.admin_ultra_unlock_expect(
    'list_individual_email_status',
    v_email ilike 'learner@example.test' and v_status = 'active',
    format('email=%s status=%s', v_email, v_status)
  );

  -- Stripe Ultra for the same learner must survive individual revoke.
  reset role;
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_learner, null, 'ultra', 'stripe', 'sub_keep_individual', now(), now() + interval '20 days'
  );
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  v_result := public.revoke_admin_ultra(v_learner);
  perform public.admin_ultra_unlock_expect(
    'individual_revoke',
    (v_result->>'ok') = 'true' and (v_result->>'revoked') = 'true',
    format('result=%s', v_result)
  );

  reset role;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_learner
    and e.source = 'stripe'
    and e.source_ref = 'sub_keep_individual'
    and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect(
    'stripe_untouched_after_individual_revoke',
    v_count = 1,
    format('stripe=%s', v_count)
  );
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  v_result := public.grant_admin_ultra(v_learner);
  perform public.admin_ultra_unlock_expect(
    'individual_regrant_after_revoke',
    (v_result->>'already_active') = 'false',
    format('result=%s', v_result)
  );

  -- Mixed group selection
  v_group := public.create_test_group('Mixed Kohorte', null);
  perform public.assign_test_group_member(v_group, v_peer, true);
  perform public.assign_test_group_member_by_email(v_group, 'other-user@example.test', false);

  -- Re-add must keep the stored choice.
  v_result := public.assign_test_group_member(v_group, v_other, true);
  perform public.admin_ultra_unlock_expect(
    'readd_keeps_ultra_choice',
    (v_result->>'already_member') = 'true' and (v_result->>'grant_ultra') = 'false',
    format('result=%s', v_result)
  );

  -- Toggle before activate
  perform public.set_test_group_member_ultra(v_group, v_other, true);
  select m.grant_ultra into v_grant_ultra
  from public.list_admin_test_group_members(v_group) m
  where m.user_id = v_other;
  perform public.admin_ultra_unlock_expect(
    'toggle_before_activate',
    v_grant_ultra is true,
    format('grant_ultra=%s', v_grant_ultra)
  );
  perform public.set_test_group_member_ultra(v_group, v_other, false);

  v_result := public.activate_test_group(v_group);
  perform public.admin_ultra_unlock_expect(
    'activate_only_flagged_members',
    (v_result->>'members_granted') = '1',
    format('result=%s', v_result)
  );

  reset role;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_peer
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect('peer_got_group_ultra', v_count = 1, format('rows=%s', v_count));

  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_other
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect('unflagged_member_no_group_ultra', v_count = 0, format('rows=%s', v_count));
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  -- Newly unlocked member in an active group shares the group end date.
  perform public.set_test_group_member_ultra(v_group, v_other, true);
  reset role;
  select g.ultra_ends_at into v_ends from public.test_groups g where g.id = v_group;
  select e.ends_at into v_ends2
  from public.user_entitlements e
  where e.user_id = v_other
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect(
    'toggle_after_activate_shares_end',
    v_ends2 = v_ends,
    format('member_ends=%s group_ends=%s', v_ends2, v_ends)
  );
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);

  -- Group without any Ultra member stays draft.
  v_group := public.create_test_group('No Ultra', null);
  perform public.assign_test_group_member(v_group, v_peer, false);
  v_denied := false;
  begin
    perform public.activate_test_group(v_group);
  exception
    when others then
      v_denied := sqlerrm ilike '%no_ultra_members%';
  end;
  select g.activated_at into v_activated from public.test_groups g where g.id = v_group;
  perform public.admin_ultra_unlock_expect(
    'activate_without_ultra_members_stays_draft',
    v_denied and v_activated is null,
    format('denied=%s activated=%s', v_denied, v_activated)
  );

  -- Removing from a group must not touch individual or Stripe Ultra.
  reset role;
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_peer, null, 'ultra', 'stripe', 'sub_keep_peer', now(), now() + interval '15 days'
  );
  set role authenticated;
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform public.grant_admin_ultra(v_peer);

  v_group := public.create_test_group('Isolation', null);
  perform public.assign_test_group_member(v_group, v_peer, true);
  perform public.activate_test_group(v_group);
  perform public.unassign_test_group_member(v_group, v_peer);

  reset role;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_peer and e.source = 'test_group' and e.source_ref = v_group::text and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect('unassign_revokes_only_group', v_count = 0, format('group_rows=%s', v_count));

  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_peer and e.source = 'admin_grant' and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect('unassign_keeps_individual', v_count = 1, format('admin_rows=%s', v_count));

  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_peer and e.source = 'stripe' and e.source_ref = 'sub_keep_peer' and e.revoked_at is null;
  perform public.admin_ultra_unlock_expect('unassign_keeps_stripe', v_count = 1, format('stripe_rows=%s', v_count));

  reset role;
end;
$$;

-- Backfill semantics: existing-style members stored with grant_ultra true keep access.
do $$
declare
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_other uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  v_group uuid;
  v_result jsonb;
begin
  insert into public.test_groups (organization_id, name, created_by)
  values (null, 'Backfill Kohorte', v_admin)
  returning id into v_group;
  insert into public.test_group_members (test_group_id, user_id, assigned_by, grant_ultra)
  values (v_group, v_other, v_admin, true);

  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  set role authenticated;
  v_result := public.activate_test_group(v_group);
  perform public.admin_ultra_unlock_expect(
    'backfilled_member_still_gets_ultra',
    (v_result->>'members_granted') = '1',
    format('result=%s', v_result)
  );
  reset role;
end;
$$;

-- Expire then re-grant individual Ultra with a full new window.
update public.user_entitlements
set
  starts_at = now() - interval '4 months',
  ends_at = now() - interval '1 month',
  updated_at = now()
where user_id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1'
  and source = 'admin_grant'
  and revoked_at is null;

do $$
declare
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_result jsonb;
  v_starts timestamptz;
  v_ends timestamptz;
  v_status text;
  v_plan text;
begin
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  set role authenticated;

  select l.status into v_status
  from public.list_admin_ultra_grants() l
  where l.user_id = v_learner;
  perform public.admin_ultra_unlock_expect(
    'individual_expired_status',
    v_status = 'expired',
    format('status=%s', v_status)
  );

  v_result := public.grant_admin_ultra(v_learner);
  v_starts := (v_result->>'starts_at')::timestamptz;
  v_ends := (v_result->>'ends_at')::timestamptz;
  perform public.admin_ultra_unlock_expect(
    'individual_regrant_after_expiry',
    (v_result->>'already_active') = 'false'
      and v_ends = v_starts + interval '3 months',
    format('result=%s', v_result)
  );
  reset role;

  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  v_plan := public.get_effective_plan(null);
  perform public.admin_ultra_unlock_expect(
    'learner_ultra_from_remaining_sources',
    v_plan = 'ultra',
    format('plan=%s', v_plan)
  );
  reset role;
end;
$$;

-- Default for new members is false.
do $$
declare
  v_default text;
  v_nullable text;
begin
  select column_default, is_nullable
  into v_default, v_nullable
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'test_group_members'
    and column_name = 'grant_ultra';
  perform public.admin_ultra_unlock_expect(
    'grant_ultra_default_false_not_null',
    v_nullable = 'NO' and v_default ilike '%false%',
    format('default=%s nullable=%s', v_default, v_nullable)
  );
end;
$$;

do $$
declare
  v_failed int;
begin
  select count(*) into v_failed
  from public.admin_ultra_unlock_test_results
  where ok is not true;
  if v_failed > 0 then
    raise exception 'admin_ultra_unlock tests failed: %', (
      select string_agg(case_id || ': ' || detail, '; ')
      from public.admin_ultra_unlock_test_results
      where ok is not true
    );
  end if;
end;
$$;

select case_id, ok, detail
from public.admin_ultra_unlock_test_results
order by seq;
