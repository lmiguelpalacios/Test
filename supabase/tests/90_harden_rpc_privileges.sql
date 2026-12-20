-- Isolated local tests for RPC privilege hardening.
-- Never against nordlicht-handels / TrueFuel / production.
-- Asserts has_function_privilege and pg_proc.proconfig after
-- 20261221000000_harden_rpc_privileges.sql.

drop table if exists public.harden_rpc_privileges_test_results;
create table public.harden_rpc_privileges_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.harden_rpc_privileges_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.harden_rpc_privileges_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

do $$
declare
  v_fn text;
  v_role text;
  v_has boolean;
  v_config text[];
  v_locked text[] := array[
    'public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone)',
    'public._referral_audit(text, uuid, uuid, uuid, jsonb)',
    'public._referral_generate_code()',
    'public._school_referral_audit(uuid, uuid, text, jsonb)',
    'public._school_referral_ensure_for_contact(uuid)',
    'public._school_referral_refresh_eligibility(uuid)',
    'public.try_complete_referral_reward(uuid, text, text, boolean, text)',
    'public.revoke_referral_reward_for_purchase(text, text)',
    'public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid)'
  ];
  v_service text[] := array[
    'public.try_complete_referral_reward(uuid, text, text, boolean, text)',
    'public.revoke_referral_reward_for_purchase(text, text)',
    'public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid)'
  ];
  v_search text[] := array[
    'public._referral_generate_code()',
    'public.referral_ultra_duration()',
    'public.school_contact_global_rate_limit()',
    'public.school_contact_ip_rate_limit()',
    'public.school_contact_rate_window()',
    'public.test_group_ultra_duration()'
  ];
begin
  foreach v_fn in array v_locked loop
    foreach v_role in array array['anon', 'authenticated'] loop
      v_has := has_function_privilege(v_role, v_fn, 'EXECUTE');
      perform public.harden_rpc_privileges_expect(
        format('%s_no_execute_%s', v_role, replace(v_fn, 'public.', '')),
        v_has is not true,
        format('%s EXECUTE on %s = %s', v_role, v_fn, v_has)
      );
    end loop;
  end loop;

  foreach v_fn in array v_service loop
    v_has := has_function_privilege('service_role', v_fn, 'EXECUTE');
    perform public.harden_rpc_privileges_expect(
      format('service_role_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('service_role EXECUTE on %s = %s', v_fn, v_has)
    );
  end loop;

  foreach v_fn in array v_search loop
    select p.proconfig into v_config
    from pg_proc p
    where p.oid = v_fn::regprocedure;
    perform public.harden_rpc_privileges_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;
end;
$$;

-- Fail the suite if any case failed
do $$
declare
  v_failed int;
begin
  select count(*) into v_failed
  from public.harden_rpc_privileges_test_results
  where ok is not true;
  if v_failed > 0 then
    raise exception 'harden_rpc_privileges tests failed: %', (
      select string_agg(case_id || ': ' || detail, '; ')
      from public.harden_rpc_privileges_test_results
      where ok is not true
    );
  end if;
end;
$$;

-- Expect: 0 failed rows
select case_id, ok, detail
from public.harden_rpc_privileges_test_results
where ok is not true;
