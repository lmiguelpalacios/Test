-- Isolated local tests for PR8 test-group Ultra grants.
-- Never against nordlicht-handels / TrueFuel / production.
-- Flow: assign -> activate -> remove -> re-assign => exactly one active
-- test_group Ultra grant. Stripe rows stay untouched.

drop table if exists public.test_group_grant_test_results;
create table public.test_group_grant_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.test_group_grant_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.test_group_grant_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

truncate auth.users cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'owner-a@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'student-a@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('TG Org A', 'tg-org-a');
reset role;

insert into public.organization_members (organization_id, user_id, role)
select o.id, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'student'
from public.organizations o
where o.slug = 'tg-org-a';

-- Existing Stripe Ultra for the student must survive test-group revoke/reassign.
insert into public.user_entitlements (
  user_id, plan_id, source, source_ref, starts_at, ends_at
) values (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  'ultra',
  'stripe',
  'sub_keep_me',
  now(),
  now() + interval '20 days'
);

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;

do $$
declare
  v_org uuid;
  v_group uuid;
  v_student uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_active int;
  v_stripe int;
  v_total_tg int;
begin
  select id into v_org from public.organizations where slug = 'tg-org-a';
  v_group := public.create_test_group(v_org, 'Reassign Kohorte', null);
  perform public.assign_test_group_member(v_group, v_student);
  perform public.activate_test_group(v_group);

  select count(*) into v_active
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.plan_id = 'ultra'
    and e.revoked_at is null;
  perform public.test_group_grant_expect(
    'activate_one_active',
    v_active = 1,
    format('active after activate = %s', v_active)
  );

  perform public.unassign_test_group_member(v_group, v_student);

  select count(*) into v_active
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.plan_id = 'ultra'
    and e.revoked_at is null;
  perform public.test_group_grant_expect(
    'unassign_revokes_test_group',
    v_active = 0,
    format('active after unassign = %s', v_active)
  );

  select count(*) into v_stripe
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'stripe'
    and e.source_ref = 'sub_keep_me'
    and e.revoked_at is null;
  perform public.test_group_grant_expect(
    'stripe_untouched_after_unassign',
    v_stripe = 1,
    format('active stripe after unassign = %s', v_stripe)
  );

  perform public.assign_test_group_member(v_group, v_student);

  select count(*) into v_active
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.plan_id = 'ultra'
    and e.revoked_at is null;
  select count(*) into v_total_tg
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'test_group'
    and e.source_ref = v_group::text
    and e.plan_id = 'ultra';
  perform public.test_group_grant_expect(
    'reassign_exactly_one_active',
    v_active = 1,
    format('active after reassign = %s (total test_group rows = %s)', v_active, v_total_tg)
  );

  select count(*) into v_stripe
  from public.user_entitlements e
  where e.user_id = v_student
    and e.source = 'stripe'
    and e.source_ref = 'sub_keep_me'
    and e.revoked_at is null;
  perform public.test_group_grant_expect(
    'stripe_untouched_after_reassign',
    v_stripe = 1,
    format('active stripe after reassign = %s', v_stripe)
  );
end;
$$;

reset role;

-- Expect: 0 failed rows
select case_id, ok, detail
from public.test_group_grant_test_results
where ok is not true;
