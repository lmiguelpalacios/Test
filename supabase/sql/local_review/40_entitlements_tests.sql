-- Isolated local tests for Migration A (entitlements).
-- Never against nordlicht-handels / TrueFuel / production.
-- Results: public.entitlement_test_results (ok true/false). Do not mark untested as pass.

drop table if exists public.entitlement_test_results;
create table public.entitlement_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.entitlement_expect(p_case text, p_ok boolean, p_detail text)
returns void
language sql
as $$
  insert into public.entitlement_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
truncate auth.users cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'user-a@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'user-b@example.test'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'user-flow@example.test'),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'user-ultra@example.test'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', 'user-expired@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('Ent Org A', 'ent-org-a');
reset role;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', false);
set role authenticated;
select public.create_organization('Ent Org B', 'ent-org-b');
reset role;

select set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', false);
set role authenticated;
select public.create_organization('Ent Org Flow', 'ent-org-flow');
reset role;

select set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', false);
set role authenticated;
select public.create_organization('Ent Org Ultra', 'ent-org-ultra');
reset role;

select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', false);
set role authenticated;
select public.create_organization('Ent Org Exp', 'ent-org-exp');
reset role;

-- Grants as table owner (simulates webhook / service_role; clients cannot write)
insert into public.user_entitlements (user_id, plan_id, source, ends_at)
values
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'flow', 'manual', null),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'ultra', 'manual', now() + interval '30 days');

insert into public.user_entitlements (user_id, plan_id, source, starts_at, ends_at, revoked_at)
values
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    'ultra',
    'manual',
    now() - interval '10 days',
    now() - interval '1 day',
    null
  ),
  (
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    'flow',
    'manual',
    now() - interval '10 days',
    null,
    now() - interval '1 hour'
  );

-- B gets a grant so A-cannot-read-B is meaningful
insert into public.user_entitlements (user_id, plan_id, source)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'flow', 'manual');

do $$
declare
  org_a uuid;
  org_b uuid;
  org_flow uuid;
  org_ultra uuid;
  org_exp uuid;
  claim jsonb;
  plan text;
  n int;
  raised boolean;
  denied boolean;
begin
  select id into org_a from public.organizations where slug = 'ent-org-a';
  select id into org_b from public.organizations where slug = 'ent-org-b';
  select id into org_flow from public.organizations where slug = 'ent-org-flow';
  select id into org_ultra from public.organizations where slug = 'ent-org-ultra';
  select id into org_exp from public.organizations where slug = 'ent-org-exp';

  -- =========================================================================
  -- 1 unauthenticated denied
  -- =========================================================================
  denied := false;
  begin
    set role anon;
    perform set_config('request.jwt.claim.sub', '', false);
    perform public.claim_free_catalog_task(org_a, 'grundlagen', 'ex-1');
    reset role;
  exception
    when insufficient_privilege then
      denied := true;
      reset role;
    when others then
      denied := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '1_unauth_claim_rpc',
    denied,
    format('anon claim denied=%s', denied)
  );

  denied := false;
  begin
    set role anon;
    perform public.get_effective_plan(org_a);
    reset role;
  exception
    when insufficient_privilege then
      denied := true;
      reset role;
    when others then
      denied := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '1_unauth_get_plan_rpc',
    denied,
    format('anon get_effective_plan denied=%s', denied)
  );

  denied := false;
  begin
    set role anon;
    perform (select count(*) from public.user_entitlements);
    reset role;
  exception
    when insufficient_privilege then
      denied := true;
      reset role;
    when others then
      denied := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '1_unauth_select_entitlements',
    denied,
    format('anon select user_entitlements denied=%s', denied)
  );

  denied := false;
  begin
    set role authenticated;
    perform set_config('request.jwt.claim.sub', '', false);
    claim := public.claim_free_catalog_task(org_a, 'grundlagen', 'ex-1');
    reset role;
    denied := (claim ->> 'allowed') = 'false'
      and (claim ->> 'reason') = 'not_authenticated';
  exception
    when others then
      denied := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '1_unauth_authenticated_no_jwt',
    denied,
    format('authenticated empty jwt claim=%s', claim)
  );

  -- =========================================================================
  -- 2 Free opens one task per category
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  plan := public.get_effective_plan(org_a);
  claim := public.claim_free_catalog_task(org_a, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    '2_free_open_one',
    plan = 'free'
      and (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'claimed'
      and (claim ->> 'opened_task_id') = 'ex-1',
    format('plan=%s claim=%s', plan, claim)
  );

  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_a, 'umsatzsteuer', 'ex-9');
  reset role;
  perform public.entitlement_expect(
    '2_free_open_other_category',
    (claim ->> 'allowed') = 'true'
      and (claim ->> 'opened_task_id') = 'ex-9',
    format('claim=%s', claim)
  );

  -- =========================================================================
  -- 3 Free reopens same task
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_a, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    '3_free_reopen_same',
    (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'already_claimed'
      and (claim ->> 'opened_task_id') = 'ex-1',
    format('claim=%s', claim)
  );

  -- =========================================================================
  -- 4 Free cannot open second task same category
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_a, 'grundlagen', 'ex-2');
  reset role;
  perform public.entitlement_expect(
    '4_free_second_same_category',
    (claim ->> 'allowed') = 'false'
      and (claim ->> 'reason') = 'category_limit'
      and (claim ->> 'opened_task_id') = 'ex-1',
    format('claim=%s', claim)
  );

  -- =========================================================================
  -- 5 Flow opens multiple
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', false);
  set role authenticated;
  plan := public.get_effective_plan(org_flow);
  claim := public.claim_free_catalog_task(org_flow, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    '5_flow_open_first',
    plan = 'flow'
      and (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'full_catalog',
    format('plan=%s claim=%s', plan, claim)
  );

  perform set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_flow, 'grundlagen', 'ex-2');
  reset role;
  perform public.entitlement_expect(
    '5_flow_open_second_same_category',
    (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'full_catalog',
    format('claim=%s', claim)
  );

  select count(*) into n
  from public.free_catalog_opens
  where user_id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  perform public.entitlement_expect(
    '5_flow_no_free_slot_row',
    n = 0,
    format('flow free_catalog_opens rows=%s', n)
  );

  -- =========================================================================
  -- 6 Ultra opens multiple
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', false);
  set role authenticated;
  plan := public.get_effective_plan(org_ultra);
  claim := public.claim_free_catalog_task(org_ultra, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    '6_ultra_open_first',
    plan = 'ultra'
      and (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'full_catalog',
    format('plan=%s claim=%s', plan, claim)
  );

  perform set_config('request.jwt.claim.sub', 'dddddddd-dddd-dddd-dddd-ddddddddddd1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_ultra, 'grundlagen', 'ex-3');
  reset role;
  perform public.entitlement_expect(
    '6_ultra_open_second_same_category',
    (claim ->> 'allowed') = 'true'
      and (claim ->> 'reason') = 'full_catalog',
    format('claim=%s', claim)
  );

  -- =========================================================================
  -- 7 user A cannot read B entitlements
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  select count(*) into n
  from public.user_entitlements
  where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  reset role;
  perform public.entitlement_expect(
    '7_a_cannot_read_b_entitlements',
    n = 0,
    format('A sees B entitlement rows=%s', n)
  );

  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  select count(*) into n from public.user_entitlements;
  reset role;
  perform public.entitlement_expect(
    '7_a_sees_only_own_or_none',
    n = 0,
    format('A total visible entitlement rows=%s (A is Free)', n)
  );

  -- B can read own
  perform set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', false);
  set role authenticated;
  select count(*) into n
  from public.user_entitlements
  where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  reset role;
  perform public.entitlement_expect(
    '7_b_reads_own',
    n = 1,
    format('B own entitlement rows=%s', n)
  );

  -- =========================================================================
  -- 8 user A cannot change B entitlements
  -- =========================================================================
  raised := false;
  begin
    perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
    set role authenticated;
    insert into public.user_entitlements (user_id, plan_id, source)
    values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'ultra', 'manual');
    reset role;
  exception
    when insufficient_privilege then
      raised := true;
      reset role;
    when others then
      raised := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '8_a_cannot_insert_b',
    raised,
    format('insert denied=%s', raised)
  );

  raised := false;
  begin
    perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
    set role authenticated;
    update public.user_entitlements
      set plan_id = 'ultra'
      where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
    reset role;
  exception
    when insufficient_privilege then
      raised := true;
      reset role;
    when others then
      raised := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '8_a_cannot_update_b',
    raised,
    format('update denied=%s', raised)
  );

  raised := false;
  begin
    perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
    set role authenticated;
    delete from public.user_entitlements
      where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
    reset role;
  exception
    when insufficient_privilege then
      raised := true;
      reset role;
    when others then
      raised := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '8_a_cannot_delete_b',
    raised,
    format('delete denied=%s', raised)
  );

  select count(*) into n
  from public.user_entitlements
  where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1'
    and plan_id = 'flow';
  perform public.entitlement_expect(
    '8_b_grant_unchanged',
    n = 1,
    format('B still has flow grant rows=%s', n)
  );

  -- A cannot insert own grant either (client writes forbidden)
  raised := false;
  begin
    perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
    set role authenticated;
    insert into public.user_entitlements (user_id, plan_id, source)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'flow', 'manual');
    reset role;
  exception
    when insufficient_privilege then
      raised := true;
      reset role;
    when others then
      raised := true;
      reset role;
  end;
  perform public.entitlement_expect(
    '8_a_cannot_self_grant',
    raised,
    format('self-grant denied=%s', raised)
  );

  -- =========================================================================
  -- 11 expired/revoked grant no access
  -- =========================================================================
  perform set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', false);
  set role authenticated;
  plan := public.get_effective_plan(org_exp);
  claim := public.claim_free_catalog_task(org_exp, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    '11_expired_revoked_plan_free',
    plan = 'free',
    format('plan=%s (expired ultra + revoked flow)', plan)
  );
  perform public.entitlement_expect(
    '11_expired_revoked_first_open',
    (claim ->> 'allowed') = 'true'
      and (claim ->> 'plan_id') = 'free',
    format('claim=%s', claim)
  );

  perform set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_exp, 'grundlagen', 'ex-2');
  reset role;
  perform public.entitlement_expect(
    '11_expired_revoked_second_denied',
    (claim ->> 'allowed') = 'false'
      and (claim ->> 'reason') = 'category_limit',
    format('claim=%s', claim)
  );

  -- Org membership still enforced
  perform set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
  set role authenticated;
  claim := public.claim_free_catalog_task(org_b, 'grundlagen', 'ex-1');
  reset role;
  perform public.entitlement_expect(
    'extra_org_membership',
    (claim ->> 'allowed') = 'false'
      and (claim ->> 'reason') = 'not_org_member',
    format('claim=%s', claim)
  );

  -- Volatility audit
  perform public.entitlement_expect(
    'audit_entitlement_is_active_stable',
    (
      select p.provolatile = 's'
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'entitlement_is_active'
    ),
    'entitlement_is_active must be STABLE'
  );
  perform public.entitlement_expect(
    'audit_plan_rank_immutable',
    (
      select p.provolatile = 'i'
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'plan_rank'
    ),
    'plan_rank must be IMMUTABLE'
  );
  perform public.entitlement_expect(
    'audit_get_effective_plan_stable',
    (
      select p.provolatile = 's' and p.prosecdef
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'get_effective_plan'
    ),
    'get_effective_plan STABLE + DEFINER'
  );
  perform public.entitlement_expect(
    'audit_claim_volatile_definer',
    (
      select p.provolatile = 'v' and p.prosecdef
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'claim_free_catalog_task'
    ),
    'claim_free_catalog_task VOLATILE + DEFINER'
  );
end;
$$;

-- Parallel result row is filled by the runner after concurrent sessions.
select
  count(*) filter (where ok) as passed,
  count(*) filter (where not ok) as failed,
  count(*) as total
from public.entitlement_test_results;
