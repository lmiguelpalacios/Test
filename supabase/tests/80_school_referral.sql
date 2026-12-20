-- Isolated local tests for PR11 school referral prizes.
-- Never against nordlicht-handels / TrueFuel / production.
-- Covers: platform_admins vs org owner, no direct UPDATE, FOR UPDATE / idempotent
-- approve, no self-referral, state transitions, submit still service_role-only.

drop table if exists public.school_referral_test_results;
create table public.school_referral_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.school_referral_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.school_referral_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

truncate auth.users cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'referrer@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.create_organization('School Referral Org', 'school-referral-org');
reset role;

insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local test operator');

-- Optional personal referral code for self-referral case
insert into public.referral_codes (user_id, code)
values ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'FREUND99')
on conflict (user_id) do update set code = excluded.code;

do $$
declare
  v_owner uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_admin uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_referrer uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_result jsonb;
  v_id uuid;
  v_prize uuid;
  v_count int;
  v_denied boolean;
  v_status text;
  v_fn text;
begin
  -- submit remains service_role-only (PR10 guarantee preserved)
  set local role anon;
  v_denied := false;
  begin
    perform public.submit_school_contact(
      'Anon', 'Gymnasium', 'Addr', null,
      'Name', '+49 1', 'anon@example.test',
      null, null, null, null, null, 'Empfehler', 'hash', null
    );
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.school_referral_expect(
    'anon_still_cannot_submit',
    v_denied,
    format('anon submit denied = %s', v_denied)
  );
  reset role;

  -- service_role submit with Empfehler creates prize
  set local role service_role;
  v_result := public.submit_school_contact(
    'Referral Schule',
    'Gymnasium',
    'Hafen 1',
    null,
    'Anna',
    '+49 40 1',
    'anna@ref.schule',
    null, null, null, 40, null,
    'Kollege Müller',
    'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    v_referrer
  );
  perform public.school_referral_expect(
    'service_submit_creates_prize_id',
    v_result->>'ok' = 'true'
      and v_result->>'referral_prize_id' is not null,
    format('submit = %s', v_result)
  );
  v_id := (v_result->>'id')::uuid;
  v_prize := (v_result->>'referral_prize_id')::uuid;
  reset role;

  -- Self-referral blocked when Empfehler is own private referral code
  set local role service_role;
  v_result := public.submit_school_contact(
    'Self Schule',
    'Gymnasium',
    'Addr',
    null,
    'Self',
    '+49 1',
    'self@ref.schule',
    null, null, null, null, null,
    'FREUND99',
    'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
    v_referrer
  );
  perform public.school_referral_expect(
    'self_referral_no_prize',
    v_result->>'ok' = 'true'
      and (v_result->>'referral_prize_id' is null
           or v_result->>'referral_prize_id' = ''),
    format('self submit = %s', v_result)
  );
  reset role;

  -- Org owner forbidden on referral admin RPCs / SELECT
  perform set_config('request.jwt.claim.sub', v_owner::text, false);
  set local role authenticated;
  perform public.school_referral_expect(
    'org_owner_not_referral_admin',
    public.is_school_referral_admin() is not true,
    'owner referral admin'
  );
  v_result := public.list_school_referral_prizes();
  perform public.school_referral_expect(
    'org_owner_cannot_list_prizes',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'forbidden',
    format('owner list prizes = %s', v_result)
  );
  v_result := public.approve_school_referral_prize(v_prize, 'nope');
  perform public.school_referral_expect(
    'org_owner_cannot_approve',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'forbidden',
    format('owner approve = %s', v_result)
  );
  select count(*) into v_count from public.school_referral_prizes;
  perform public.school_referral_expect(
    'org_owner_cannot_select_prizes',
    v_count = 0,
    format('owner prize select = %s', v_count)
  );
  reset role;

  -- Platform admin: no direct UPDATE; RPC state machine
  perform set_config('request.jwt.claim.sub', v_admin::text, false);
  set local role authenticated;

  v_denied := false;
  begin
    update public.school_referral_prizes
    set status = 'approved'
    where id = v_prize;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.school_referral_expect(
    'platform_admin_no_direct_update',
    v_denied,
    format('direct update denied = %s', v_denied)
  );

  -- Approve before gates → not_eligible
  v_result := public.approve_school_referral_prize(v_prize, 'early');
  perform public.school_referral_expect(
    'approve_before_gates_blocked',
    v_result->>'ok' = 'false' and v_result->>'reason' = 'not_eligible',
    format('early approve = %s', v_result)
  );

  -- Advance contact + payment → eligible → approve (idempotent)
  perform public.update_school_contact_status(
    v_id, 'vertrag_abgeschlossen', 'deal'
  );
  v_result := public.mark_school_referral_payment(v_prize, true, 'paid');
  perform public.school_referral_expect(
    'payment_makes_eligible',
    v_result->>'ok' = 'true' and v_result->>'status' = 'eligible'
      and v_result->>'auto_payout' = 'false',
    format('payment = %s', v_result)
  );

  v_result := public.approve_school_referral_prize(v_prize, 'ok');
  perform public.school_referral_expect(
    'approve_when_eligible',
    v_result->>'ok' = 'true'
      and v_result->>'status' = 'approved'
      and v_result->>'prize_amount_cents' = '10000'
      and v_result->>'auto_payout' = 'false'
      and v_result->>'payout' = 'manual_outside_only',
    format('approve = %s', v_result)
  );

  v_result := public.approve_school_referral_prize(v_prize, 'again');
  perform public.school_referral_expect(
    'approve_idempotent',
    v_result->>'ok' = 'true'
      and v_result->>'status' = 'approved'
      and coalesce(v_result->>'idempotent', 'false') = 'true',
    format('approve again = %s', v_result)
  );

  select status into v_status
  from public.school_referral_prizes where id = v_prize;
  perform public.school_referral_expect(
    'status_approved_once',
    v_status = 'approved',
    format('status = %s', v_status)
  );

  -- FOR UPDATE present in approve function body
  v_fn := pg_get_functiondef(
    'public.approve_school_referral_prize(uuid, text)'::regprocedure
  );
  perform public.school_referral_expect(
    'approve_uses_for_update',
    position('for update' in lower(v_fn)) > 0,
    'FOR UPDATE in approve RPC'
  );

  -- submit still has advisory locks after this migration
  v_fn := pg_get_functiondef(
    'public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid)'::regprocedure
  );
  perform public.school_referral_expect(
    'submit_still_service_hardened',
    position('pg_advisory_xact_lock' in v_fn) > 0
      and position('school_contact:global' in v_fn) > 0
      and position('_school_referral_ensure_for_contact' in v_fn) > 0,
    'submit hardening preserved'
  );

  reset role;
end;
$$;

-- Fail the suite if any case failed
do $$
declare
  v_failed int;
begin
  select count(*) into v_failed
  from public.school_referral_test_results
  where ok is not true;
  if v_failed > 0 then
    raise exception 'school_referral tests failed: %', (
      select string_agg(case_id || ': ' || detail, '; ')
      from public.school_referral_test_results
      where ok is not true
    );
  end if;
end;
$$;

select case_id, ok, detail
from public.school_referral_test_results
order by seq;
