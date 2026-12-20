-- Isolated local tests for PR10 school contact intake.
-- Never against nordlicht-handels / TrueFuel / production.
-- Covers: service_role-only submit, rate limit, platform_admins vs org owner,
-- no direct UPDATE, audited status RPC.

drop table if exists public.school_contact_test_results;
create table public.school_contact_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.school_contact_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.school_contact_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

truncate auth.users cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'student@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- Org owner (NOT a platform admin)
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('School Contact Org', 'school-contact-org');
reset role;

-- Dedicated platform admin grant (migration/SQL only — not client)
insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local test operator');

do $$
declare
  v_owner uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_student uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_result jsonb;
  v_id uuid;
  v_count int;
  v_denied boolean;
  v_status text;
  v_log int;
  v_i int;
begin
  -- anon cannot execute submit_school_contact
  set local role anon;
  v_denied := false;
  begin
    perform public.submit_school_contact(
      'Anon Schule', 'Gymnasium', 'Addr 1', null,
      'Name', '+49 1', 'anon@example.test',
      null, null, null, null, null, null, 'hash1', null
    );
  exception
    when insufficient_privilege then
      v_denied := true;
    when others then
      v_denied := sqlstate = '42501';
  end;
  perform public.school_contact_expect(
    'anon_cannot_submit',
    v_denied,
    format('anon submit denied = %s', v_denied)
  );
  reset role;

  -- authenticated cannot execute submit_school_contact
  perform set_config('request.jwt.claim.sub', v_owner::text, false);
  set local role authenticated;
  v_denied := false;
  begin
    perform public.submit_school_contact(
      'Auth Schule', 'Gymnasium', 'Addr 1', null,
      'Name', '+49 1', 'auth@example.test',
      null, null, null, null, null, null, 'hash2', v_owner
    );
  exception
    when insufficient_privilege then
      v_denied := true;
    when others then
      v_denied := sqlstate = '42501';
  end;
  perform public.school_contact_expect(
    'authenticated_cannot_submit',
    v_denied,
    format('authenticated submit denied = %s', v_denied)
  );
  reset role;

  -- service_role can submit
  set local role service_role;
  v_result := public.submit_school_contact(
    'Service Schule',
    'Gymnasium',
    'Hafenstraße 1, Hamburg',
    'https://service.schule',
    'Anna Lehrer',
    '+49 40 1',
    'anna@service.schule',
    'IT',
    'it@service.schule',
    '+49 40 2',
    50,
    'Hallo',
    'Empfehler',
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    null
  );
  perform public.school_contact_expect(
    'service_role_can_submit',
    v_result->>'ok' = 'true' and v_result->>'status' = 'neu',
    format('service submit = %s', v_result)
  );
  v_id := (v_result->>'id')::uuid;
  reset role;

  -- Rate limit: 5 per IP hash / 60 min
  set local role service_role;
  for v_i in 1..4 loop
    v_result := public.submit_school_contact(
      format('Rate Schule %s', v_i),
      'Gymnasium',
      'Addr',
      null,
      'Name',
      '+49 1',
      format('rate%s@example.test', v_i),
      null, null, null, null, null, null,
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      null
    );
    perform public.school_contact_expect(
      format('rate_submit_%s', v_i),
      v_result->>'ok' = 'true',
      format('rate submit %s = %s', v_i, v_result)
    );
  end loop;
  -- 5th with same hash after the first batch: first of this hash was above? 
  -- Wait: we used a NEW hash for the loop, so 4 ok, 5th ok, 6th rate limited.
  v_result := public.submit_school_contact(
    'Rate Schule 5',
    'Gymnasium',
    'Addr',
    null,
    'Name',
    '+49 1',
    'rate5@example.test',
    null, null, null, null, null, null,
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    null
  );
  perform public.school_contact_expect(
    'rate_submit_5',
    v_result->>'ok' = 'true',
    format('rate submit 5 = %s', v_result)
  );
  v_result := public.submit_school_contact(
    'Rate Schule 6',
    'Gymnasium',
    'Addr',
    null,
    'Name',
    '+49 1',
    'rate6@example.test',
    null, null, null, null, null, null,
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    null
  );
  perform public.school_contact_expect(
    'rate_limit_after_threshold',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'rate_limited',
    format('rate limited = %s', v_result)
  );
  reset role;

  -- Advisory-lock serialization: global lock before per-IP lock before counts.
  declare
    v_fn text;
    v_global_pos int;
    v_ip_pos int;
    v_count_pos int;
  begin
    v_fn := pg_get_functiondef(
      'public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid)'::regprocedure
    );
    v_global_pos := position(
      'hashtextextended(''school_contact:global'', 0)' in v_fn
    );
    v_ip_pos := position(
      'hashtextextended(''school_contact:ip:'' || v_ip_hash, 0)' in v_fn
    );
    v_count_pos := position(
      'count(*)::integer into v_global_count' in v_fn
    );
    if v_count_pos = 0 then
      v_count_pos := position('into v_global_count' in v_fn);
    end if;
    perform public.school_contact_expect(
      'advisory_locks_present_and_ordered',
      position('pg_advisory_xact_lock' in v_fn) > 0
        and v_global_pos > 0
        and v_ip_pos > 0
        and v_count_pos > 0
        and v_global_pos < v_ip_pos
        and v_ip_pos < v_count_pos,
      format(
        'global_pos=%s ip_pos=%s count_pos=%s',
        v_global_pos,
        v_ip_pos,
        v_count_pos
      )
    );
  end;

  -- Org owner cannot list / update / is_school_contact_admin
  perform set_config('request.jwt.claim.sub', v_owner::text, false);
  set local role authenticated;
  perform public.school_contact_expect(
    'org_owner_not_admin',
    public.is_school_contact_admin() is not true,
    format('owner is_admin = %s', public.is_school_contact_admin())
  );
  v_result := public.list_school_contacts();
  perform public.school_contact_expect(
    'org_owner_cannot_list',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'forbidden',
    format('owner list = %s', v_result)
  );
  v_result := public.update_school_contact_status(v_id, 'kontaktiert', 'nope');
  perform public.school_contact_expect(
    'org_owner_cannot_update_rpc',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'forbidden',
    format('owner update rpc = %s', v_result)
  );
  select count(*) into v_count from public.school_contact_requests;
  perform public.school_contact_expect(
    'org_owner_cannot_select_rows',
    v_count = 0,
    format('owner select count = %s', v_count)
  );
  reset role;

  -- Platform admin can list + update via RPC; direct UPDATE denied
  perform set_config('request.jwt.claim.sub', v_admin::text, false);
  set local role authenticated;
  perform public.school_contact_expect(
    'platform_admin_is_admin',
    public.is_school_contact_admin() is true,
    'platform admin check'
  );
  v_result := public.list_school_contacts();
  perform public.school_contact_expect(
    'platform_admin_can_list',
    v_result->>'ok' = 'true'
      and jsonb_typeof(v_result->'items') = 'array'
      and jsonb_array_length(v_result->'items') >= 1,
    format('admin list = %s', v_result)
  );

  v_denied := false;
  begin
    update public.school_contact_requests
    set status = 'kontaktiert'
    where id = v_id;
    get diagnostics v_count = row_count;
    if v_count > 0 then
      v_denied := false;
    else
      -- 0 rows updated under RLS counts as denied for this test
      v_denied := true;
    end if;
  exception
    when insufficient_privilege then
      v_denied := true;
    when others then
      v_denied := sqlstate = '42501';
  end;
  perform public.school_contact_expect(
    'platform_admin_direct_update_denied',
    v_denied,
    format('direct update denied = %s', v_denied)
  );

  select status into v_status from public.school_contact_requests where id = v_id;
  perform public.school_contact_expect(
    'status_unchanged_after_direct_update',
    v_status = 'neu',
    format('status after direct update attempt = %s', v_status)
  );

  v_result := public.update_school_contact_status(v_id, 'kontaktiert', 'Telefonat');
  perform public.school_contact_expect(
    'platform_admin_update_rpc',
    v_result->>'ok' = 'true'
      and v_result->>'from_status' = 'neu'
      and v_result->>'status' = 'kontaktiert',
    format('admin update rpc = %s', v_result)
  );
  select count(*) into v_log
  from public.school_contact_status_log
  where request_id = v_id and to_status = 'kontaktiert';
  perform public.school_contact_expect(
    'status_log_written',
    v_log = 1,
    format('status log rows = %s', v_log)
  );
  reset role;

  -- Student also forbidden
  perform set_config('request.jwt.claim.sub', v_student::text, false);
  set local role authenticated;
  perform public.school_contact_expect(
    'student_not_admin',
    public.is_school_contact_admin() is not true,
    'student admin check'
  );
  reset role;
end;
$$;

-- Expect: 0 failed rows
select case_id, ok, detail
from public.school_contact_test_results
where ok is not true;
