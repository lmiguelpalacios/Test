-- Isolated local tests for Ultra grant notice + mail claim.
-- Never against nordlicht-handels / TrueFuel / production.

drop table if exists public.ultra_grant_notice_test_results;
create table public.ultra_grant_notice_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.ultra_grant_notice_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.ultra_grant_notice_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

grant select, insert on table public.ultra_grant_notice_test_results to anon, authenticated, service_role;
grant usage, select on sequence public.ultra_grant_notice_test_results_seq_seq to anon, authenticated, service_role;
grant execute on function public.ultra_grant_notice_expect(text, boolean, text) to anon, authenticated, service_role;

truncate auth.users cascade;
delete from public.organizations;
delete from public.ultra_grant_notices;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'org-owner@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'platform-admin@example.test'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'learner@example.test'),
  ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'other-user@example.test'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', 'peer@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

insert into public.platform_admins (user_id, note)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'local test operator')
on conflict (user_id) do nothing;

-- Privileges
do $$
declare
  v_fn text;
  v_has boolean;
  v_config text[];
  v_user_fns text[] := array[
    'public.get_pending_ultra_grant_notice()',
    'public.mark_ultra_grant_notices_seen(jsonb)'
  ];
  v_service_fns text[] := array[
    'public.list_open_ultra_grant_mails(uuid, uuid, uuid[])',
    'public.claim_ultra_grant_mail(uuid)',
    'public.begin_ultra_grant_mail_send(uuid, timestamp with time zone)',
    'public.complete_ultra_grant_mail(uuid, timestamp with time zone)',
    'public.release_ultra_grant_mail(uuid, timestamp with time zone)'
  ];
  v_locked_fns text[] := array[
    'public._ultra_grant_notice_lock(uuid, timestamp with time zone)',
    'public._ensure_ultra_grant_notice_row(uuid, timestamp with time zone, uuid)',
    'public._invalidate_unsent_ultra_grant_mail(uuid, timestamp with time zone)',
    'public._ultra_grant_mail_on_entitlement_change()'
  ];
begin
  foreach v_fn in array v_user_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE');
    perform public.ultra_grant_notice_expect(
      format('anon_no_execute_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon EXECUTE on %s = %s', v_fn, v_has)
    );
    v_has := has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.ultra_grant_notice_expect(
      format('authenticated_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('authenticated EXECUTE on %s = %s', v_fn, v_has)
    );
    select p.proconfig into v_config
    from pg_proc p
    where p.oid = v_fn::regprocedure;
    perform public.ultra_grant_notice_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;

  foreach v_fn in array v_service_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE')
      or has_function_privilege('authenticated', v_fn, 'EXECUTE');
    perform public.ultra_grant_notice_expect(
      format('client_locked_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('anon/authenticated EXECUTE on %s', v_fn)
    );
    v_has := has_function_privilege('service_role', v_fn, 'EXECUTE');
    perform public.ultra_grant_notice_expect(
      format('service_execute_%s', replace(v_fn, 'public.', '')),
      v_has is true,
      format('service_role EXECUTE on %s = %s', v_fn, v_has)
    );
    select p.proconfig into v_config
    from pg_proc p
    where p.oid = v_fn::regprocedure;
    perform public.ultra_grant_notice_expect(
      format('search_path_%s', replace(v_fn, 'public.', '')),
      coalesce(v_config, array[]::text[]) @> array['search_path=public, pg_temp'],
      format('%s proconfig = %s', v_fn, v_config)
    );
  end loop;

  foreach v_fn in array v_locked_fns loop
    v_has := has_function_privilege('anon', v_fn, 'EXECUTE')
      or has_function_privilege('authenticated', v_fn, 'EXECUTE')
      or has_function_privilege('service_role', v_fn, 'EXECUTE');
    perform public.ultra_grant_notice_expect(
      format('locked_%s', replace(v_fn, 'public.', '')),
      v_has is not true,
      format('client/service EXECUTE on %s', v_fn)
    );
  end loop;

  v_has := has_table_privilege('anon', 'public.ultra_grant_notices', 'SELECT')
    or has_table_privilege('anon', 'public.ultra_grant_notices', 'INSERT')
    or has_table_privilege('anon', 'public.ultra_grant_notices', 'UPDATE');
  perform public.ultra_grant_notice_expect(
    'anon_no_table_access',
    v_has is not true,
    format('anon table privilege = %s', v_has)
  );

  v_has := has_table_privilege('authenticated', 'public.ultra_grant_notices', 'INSERT')
    or has_table_privilege('authenticated', 'public.ultra_grant_notices', 'UPDATE')
    or has_table_privilege('authenticated', 'public.ultra_grant_notices', 'DELETE');
  perform public.ultra_grant_notice_expect(
    'authenticated_no_table_write',
    v_has is not true,
    format('authenticated write = %s', v_has)
  );

  v_has := has_table_privilege('authenticated', 'public.user_entitlements', 'UPDATE');
  perform public.ultra_grant_notice_expect(
    'authenticated_no_entitlements_update',
    v_has is not true,
    format('authenticated UPDATE user_entitlements = %s', v_has)
  );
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
    perform public.get_pending_ultra_grant_notice();
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.ultra_grant_notice_expect(
    'anon_cannot_get_notice', v_denied, format('denied=%s', v_denied)
  );
  reset role;

  perform set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', true);
  set role authenticated;
  v_denied := false;
  begin
    perform public.claim_ultra_grant_mail('00000000-0000-0000-0000-000000000001');
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  perform public.ultra_grant_notice_expect(
    'authenticated_cannot_claim_mail', v_denied, format('denied=%s', v_denied)
  );
  reset role;
end;
$$;

-- Seed: one active admin_grant + one stripe Ultra + one expired admin_grant peer
do $$
declare
  v_learner uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_other uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  v_peer uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1';
  v_admin_id uuid;
  v_peer_id uuid;
  v_stripe_id uuid;
  v_pending jsonb;
  v_marked jsonb;
  v_claim jsonb;
  v_second jsonb;
  v_starts timestamptz;
  v_denied boolean;
  v_count int;
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_learner, null, 'ultra', 'admin_grant', v_learner::text,
    now() - interval '1 day', now() + interval '80 days'
  ) returning id, starts_at into v_admin_id, v_starts;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_learner, null, 'ultra', 'stripe', 'sub_test',
    now() - interval '1 day', now() + interval '20 days'
  ) returning id into v_stripe_id;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_peer, null, 'ultra', 'admin_grant', v_peer::text,
    now() - interval '10 days', now() + interval '10 days'
  ) returning id into v_peer_id;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at, revoked_at
  ) values (
    v_other, null, 'ultra', 'admin_grant', v_other::text,
    now() - interval '10 days', now() + interval '10 days', now()
  );

  -- Learner sees own pending notice (stripe row ignored)
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'learner_pending_notice',
    (v_pending->>'show')::boolean is true and v_pending->>'ends_at' is not null,
    v_pending::text
  );

  -- Other user cannot see learner notice
  reset role;
  perform set_config('request.jwt.claim.sub', v_other::text, true);
  set role authenticated;
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'revoked_grant_hides_notice',
    (v_pending->>'show')::boolean is not true,
    v_pending::text
  );

  -- Mark own grants seen
  reset role;
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  v_pending := public.get_pending_ultra_grant_notice();
  v_marked := public.mark_ultra_grant_notices_seen(v_pending->'unlocks');
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'mark_own_notice_seen',
    (v_marked->>'ok')::boolean is true
      and (v_marked->>'marked')::int >= 1
      and (v_pending->>'show')::boolean is not true,
    format('marked=%s pending=%s', v_marked, v_pending)
  );

  -- Learner cannot mark peer rows via table update
  v_denied := false;
  begin
    update public.ultra_grant_notices
    set notice_seen_at = now()
    where user_id = v_peer;
  exception
    when insufficient_privilege then v_denied := true;
    when others then v_denied := sqlstate = '42501';
  end;
  reset role;
  select count(*) into v_count
  from public.ultra_grant_notices
  where user_id = v_peer and notice_seen_at is not null;
  perform public.ultra_grant_notice_expect(
    'learner_cannot_mark_foreign_notice',
    v_denied is true and v_count = 0,
    format('denied=%s peer_seen=%s', v_denied, v_count)
  );

  -- RLS: learner cannot select peer notice rows
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  set role authenticated;
  select count(*) into v_count
  from public.ultra_grant_notices
  where user_id = v_peer;
  perform public.ultra_grant_notice_expect(
    'rls_hides_foreign_notice_rows',
    v_count = 0,
    format('visible_peer_rows=%s', v_count)
  );
  reset role;

  -- Claim mail for peer grant
  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_peer_id);
  perform public.ultra_grant_notice_expect(
    'claim_returns_db_email_and_end',
    (v_claim->>'ok')::boolean is true
      and v_claim->>'email' = 'peer@example.test'
      and v_claim->>'ends_at' is not null
      and v_claim->>'user_id' = v_peer::text,
    v_claim::text
  );

  v_second := public.claim_ultra_grant_mail(v_peer_id);
  perform public.ultra_grant_notice_expect(
    'double_claim_in_flight',
    (v_second->>'ok')::boolean is not true
      and v_second->>'reason' = 'in_flight',
    v_second::text
  );

  -- Stripe grant is out of scope
  v_second := public.claim_ultra_grant_mail(v_stripe_id);
  perform public.ultra_grant_notice_expect(
    'stripe_grant_out_of_scope',
    (v_second->>'ok')::boolean is not true
      and v_second->>'reason' = 'out_of_scope',
    v_second::text
  );

  -- Failed send releases claim
  perform public.release_ultra_grant_mail(
    v_peer_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  v_second := public.claim_ultra_grant_mail(v_peer_id);
  perform public.ultra_grant_notice_expect(
    'release_allows_retry_claim',
    (v_second->>'ok')::boolean is true,
    v_second::text
  );

  perform public.ultra_grant_notice_expect(
    'complete_rejects_claimed_without_sending',
    (public.complete_ultra_grant_mail(
      v_peer_id, (v_second->>'grant_starts_at')::timestamptz
    )->>'ok')::boolean is not true,
    'complete before begin'
  );
  perform public.begin_ultra_grant_mail_send(
    v_peer_id, (v_second->>'grant_starts_at')::timestamptz
  );
  perform public.complete_ultra_grant_mail(
    v_peer_id, (v_second->>'grant_starts_at')::timestamptz
  );
  v_claim := public.claim_ultra_grant_mail(v_peer_id);
  perform public.ultra_grant_notice_expect(
    'sent_claim_is_idempotent',
    (v_claim->>'ok')::boolean is not true
      and v_claim->>'reason' = 'already_sent',
    v_claim::text
  );
  reset role;
end;
$$;

-- Legacy skip: a row marked skipped_legacy cannot be claimed
do $$
declare
  v_id uuid;
  v_claim jsonb;
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    null, 'ultra', 'test_group', 'legacy-group',
    now() - interval '2 days', now() + interval '40 days'
  ) returning id into v_id;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status
  )
  select e.id, e.starts_at, e.user_id, 'skipped_legacy'
  from public.user_entitlements e
  where e.id = v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  perform public.ultra_grant_notice_expect(
    'legacy_grant_skipped',
    (v_claim->>'ok')::boolean is not true
      and v_claim->>'reason' = 'skipped_legacy',
    v_claim::text
  );
  reset role;
end;
$$;

-- Claim, then revoke, then begin: no send transition.
do $$
declare
  v_id uuid;
  v_claim jsonb;
  v_begin jsonb;
  v_status text;
  v_revoked boolean := false;
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    'dddddddd-dddd-dddd-dddd-ddddddddddd1',
    null, 'ultra', 'test_group', 'revoke-group',
    now() - interval '1 hour', now() + interval '20 days'
  ) returning id into v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  reset role;

  begin
    update public.user_entitlements
    set revoked_at = now(), updated_at = now()
    where id = v_id;
    v_revoked := true;
  exception
    when others then
      v_revoked := false;
  end;

  select n.mail_status into v_status
  from public.ultra_grant_notices n
  where n.entitlement_id = v_id
    and n.grant_starts_at = (v_claim->>'grant_starts_at')::timestamptz;

  set role service_role;
  v_begin := public.begin_ultra_grant_mail_send(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  perform public.ultra_grant_notice_expect(
    'revoke_after_claim_blocks_send',
    v_revoked is true
      and v_status = 'failed'
      and (v_begin->>'ok')::boolean is not true
      and (v_begin->>'active')::boolean is not true,
    format('revoked=%s status=%s begin=%s', v_revoked, v_status, v_begin)
  );
  reset role;
end;
$$;

-- Revoke after sending: revoke succeeds and sending stays completable.
do $$
declare
  v_id uuid;
  v_claim jsonb;
  v_begin jsonb;
  v_complete jsonb;
  v_status text;
  v_revoked_at timestamptz;
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    null, 'ultra', 'test_group', 'sending-revoke-group',
    now() - interval '1 hour', now() + interval '15 days'
  ) returning id into v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  v_begin := public.begin_ultra_grant_mail_send(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  reset role;

  update public.user_entitlements
  set revoked_at = now(), updated_at = now()
  where id = v_id;

  select e.revoked_at into v_revoked_at
  from public.user_entitlements e
  where e.id = v_id;

  select n.mail_status into v_status
  from public.ultra_grant_notices n
  where n.entitlement_id = v_id
    and n.grant_starts_at = (v_claim->>'grant_starts_at')::timestamptz;

  set role service_role;
  v_complete := public.complete_ultra_grant_mail(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  perform public.ultra_grant_notice_expect(
    'revoke_after_sending_succeeds',
    (v_begin->>'ok')::boolean is true
      and v_revoked_at is not null
      and v_status = 'sending'
      and (v_complete->>'ok')::boolean is true,
    format('begin=%s status=%s complete=%s revoked=%s', v_begin, v_status, v_complete, v_revoked_at)
  );
  reset role;
end;
$$;

-- Revoke then re-grant is a new unlock and can be claimed once.
do $$
declare
  v_id uuid;
  v_claim jsonb;
  v_again jsonb;
  v_new_starts timestamptz := now();
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    'dddddddd-dddd-dddd-dddd-ddddddddddd1',
    null, 'ultra', 'admin_grant', 'dddddddd-dddd-dddd-dddd-ddddddddddd1',
    now() - interval '2 days', now() + interval '20 days'
  ) returning id into v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  perform public.begin_ultra_grant_mail_send(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  perform public.complete_ultra_grant_mail(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  reset role;

  update public.user_entitlements
  set revoked_at = now(), updated_at = now()
  where id = v_id;

  update public.user_entitlements
  set
    revoked_at = null,
    starts_at = v_new_starts,
    ends_at = v_new_starts + interval '90 days',
    updated_at = now()
  where id = v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  perform public.begin_ultra_grant_mail_send(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  perform public.complete_ultra_grant_mail(
    v_id, (v_claim->>'grant_starts_at')::timestamptz
  );
  v_again := public.claim_ultra_grant_mail(v_id);
  perform public.ultra_grant_notice_expect(
    'regrant_after_revoke_one_new_mail',
    (v_claim->>'ok')::boolean is true
      and (v_claim->>'grant_starts_at')::timestamptz = v_new_starts
      and (v_again->>'ok')::boolean is not true
      and v_again->>'reason' = 'already_sent',
    format('claim=%s again=%s', v_claim, v_again)
  );
  reset role;
end;
$$;

-- Re-grant after expiry is a new unlock (new starts_at on the same row)
do $$
declare
  v_id uuid;
  v_old_starts timestamptz;
  v_new_starts timestamptz := now();
  v_pending jsonb;
  v_claim jsonb;
begin
  select e.id, e.starts_at
  into v_id, v_old_starts
  from public.user_entitlements e
  where e.user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1'
    and e.source = 'admin_grant'
    and e.plan_id = 'ultra'
    and e.revoked_at is null
  limit 1;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, notice_seen_at, mail_status, mail_sent_at
  ) values (
    v_id, v_old_starts, 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    now() - interval '1 day', 'sent', now() - interval '1 day'
  )
  on conflict (entitlement_id, grant_starts_at) do update
    set notice_seen_at = excluded.notice_seen_at,
        mail_status = 'sent',
        mail_sent_at = excluded.mail_sent_at;

  update public.user_entitlements
  set starts_at = v_new_starts,
      ends_at = v_new_starts + interval '90 days',
      revoked_at = null,
      updated_at = now()
  where id = v_id;

  perform set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', true);
  set role authenticated;
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'regrant_shows_notice_again',
    (v_pending->>'show')::boolean is true,
    v_pending::text
  );
  reset role;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  perform public.ultra_grant_notice_expect(
    'regrant_allows_new_mail_claim',
    (v_claim->>'ok')::boolean is true
      and (v_claim->>'grant_starts_at')::timestamptz = v_new_starts,
    v_claim::text
  );
  reset role;
end;
$$;

-- Concurrent grants: notice uses latest end date; mark covers both
do $$
declare
  v_user uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_pending jsonb;
  v_end_a timestamptz := now() + interval '10 days';
  v_end_b timestamptz := now() + interval '40 days';
begin
  -- Clear previous seen admin_grant by inserting a second active test_group grant
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user, null, 'ultra', 'test_group', 'notice-group-a',
    now() - interval '1 hour', v_end_a
  );
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user, null, 'ultra', 'test_group', 'notice-group-b',
    now() - interval '1 hour', v_end_b
  );

  perform set_config('request.jwt.claim.sub', v_user::text, true);
  set role authenticated;
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'concurrent_grants_use_latest_end',
    (v_pending->>'show')::boolean is true
      and (v_pending->>'ends_at')::timestamptz = v_end_b,
    v_pending::text
  );
  perform public.mark_ultra_grant_notices_seen(v_pending->'unlocks');
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'mark_covers_all_concurrent_grants',
    (v_pending->>'show')::boolean is not true,
    v_pending::text
  );
  reset role;
end;
$$;

-- A grant that arrives after the notice was loaded stays unseen.
do $$
declare
  v_user uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_pending jsonb;
  v_loaded jsonb;
  v_marked jsonb;
begin
  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user, null, 'ultra', 'admin_grant', v_user::text,
    now() - interval '1 hour', now() + interval '12 days'
  );

  perform set_config('request.jwt.claim.sub', v_user::text, true);
  set role authenticated;
  v_loaded := public.get_pending_ultra_grant_notice();
  reset role;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user, null, 'ultra', 'test_group', 'late-group',
    now() - interval '10 minutes', now() + interval '50 days'
  );

  perform set_config('request.jwt.claim.sub', v_user::text, true);
  set role authenticated;
  v_marked := public.mark_ultra_grant_notices_seen(v_loaded->'unlocks');
  v_pending := public.get_pending_ultra_grant_notice();
  perform public.ultra_grant_notice_expect(
    'mark_leaves_grant_that_arrived_after_load',
    (v_marked->>'marked')::int = 1
      and (v_pending->>'show')::boolean is true
      and jsonb_array_length(v_pending->'unlocks') = 1,
    format('loaded=%s marked=%s pending=%s', v_loaded, v_marked, v_pending)
  );
  reset role;
end;
$$;

-- list_open skips sent, legacy, and fresh in-flight rows, and caps the batch at 5.
do $$
declare
  v_group uuid := '33333333-3333-4333-8333-333333333333';
  v_ids uuid[] := array[]::uuid[];
  v_id uuid;
  v_list jsonb;
  v_i int;
  v_user uuid;
begin
  for v_i in 1..9 loop
    v_user := ('12121212-1212-1212-1212-' || lpad(v_i::text, 12, '0'))::uuid;
    insert into auth.users (id, email)
    values (v_user, format('open%s@example.test', v_i))
    on conflict (id) do nothing;

    insert into public.user_entitlements (
      user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
    ) values (
      v_user, null, 'ultra', 'test_group', v_group::text,
      now() - interval '1 hour', now() + interval '20 days'
    ) returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_sent_at
  )
  select e.id, e.starts_at, e.user_id, 'sent', now()
  from public.user_entitlements e
  where e.id = v_ids[1];

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status
  )
  select e.id, e.starts_at, e.user_id, 'skipped_legacy'
  from public.user_entitlements e
  where e.id = v_ids[2];

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_claimed_at
  )
  select e.id, e.starts_at, e.user_id, 'sending', now()
  from public.user_entitlements e
  where e.id = v_ids[3];

  set role service_role;
  v_list := public.list_open_ultra_grant_mails(null, null);
  perform public.ultra_grant_notice_expect(
    'list_open_requires_target',
    (v_list->>'ok')::boolean is not true,
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(null, v_group);
  perform public.ultra_grant_notice_expect(
    'list_open_skips_closed_and_caps_batch',
    (v_list->>'ok')::boolean is true
      and (v_list->>'remaining')::int = 6
      and jsonb_array_length(v_list->'ids') = 5
      and not (v_list->'ids' ? v_ids[1]::text)
      and not (v_list->'ids' ? v_ids[2]::text)
      and not (v_list->'ids' ? v_ids[3]::text)
      and (v_list->>'in_flight')::int = 1
      and v_list::text not like '%@%',
    v_list::text
  );
  reset role;
end;
$$;

-- Fresh claimed and sending rows count as in_flight, stay out of ids, and
-- remain visible when p_exclude names them. After 2 minutes they are open again.
-- Sent and skipped_legacy never count as in_flight.
do $$
declare
  v_user_sending uuid := '16161616-1616-1616-1616-000000000001';
  v_user_claimed uuid := '16161616-1616-1616-1616-000000000002';
  v_user_sent uuid := '16161616-1616-1616-1616-000000000003';
  v_user_legacy uuid := '16161616-1616-1616-1616-000000000004';
  v_sending uuid;
  v_claimed uuid;
  v_sent uuid;
  v_legacy uuid;
  v_list jsonb;
begin
  insert into auth.users (id, email) values
    (v_user_sending, 'flight-sending@example.test'),
    (v_user_claimed, 'flight-claimed@example.test'),
    (v_user_sent, 'flight-sent@example.test'),
    (v_user_legacy, 'flight-legacy@example.test')
  on conflict (id) do nothing;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user_sending, null, 'ultra', 'admin_grant', v_user_sending::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_sending;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user_claimed, null, 'ultra', 'admin_grant', v_user_claimed::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_claimed;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user_sent, null, 'ultra', 'admin_grant', v_user_sent::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_sent;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    v_user_legacy, null, 'ultra', 'admin_grant', v_user_legacy::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_legacy;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_claimed_at
  )
  select e.id, e.starts_at, e.user_id, 'sending', now()
  from public.user_entitlements e where e.id = v_sending;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_claimed_at
  )
  select e.id, e.starts_at, e.user_id, 'claimed', now()
  from public.user_entitlements e where e.id = v_claimed;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_sent_at
  )
  select e.id, e.starts_at, e.user_id, 'sent', now()
  from public.user_entitlements e where e.id = v_sent;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status
  )
  select e.id, e.starts_at, e.user_id, 'skipped_legacy'
  from public.user_entitlements e where e.id = v_legacy;

  set role service_role;

  v_list := public.list_open_ultra_grant_mails(v_user_sending, null, '{}');
  perform public.ultra_grant_notice_expect(
    'fresh_sending_counts_as_in_flight',
    (v_list->>'ok')::boolean is true
      and (v_list->>'in_flight')::int = 1
      and (v_list->>'remaining')::int = 0
      and jsonb_array_length(v_list->'ids') = 0
      and v_list::text not like '%@%',
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(
    v_user_sending, null, array[v_sending]
  );
  perform public.ultra_grant_notice_expect(
    'in_flight_visible_despite_exclude',
    (v_list->>'in_flight')::int = 1
      and jsonb_array_length(v_list->'ids') = 0
      and (v_list->>'remaining')::int = 0,
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(v_user_claimed, null, '{}');
  perform public.ultra_grant_notice_expect(
    'fresh_claimed_counts_as_in_flight',
    (v_list->>'in_flight')::int = 1
      and (v_list->>'remaining')::int = 0
      and jsonb_array_length(v_list->'ids') = 0,
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(v_user_sent, null, '{}');
  perform public.ultra_grant_notice_expect(
    'sent_never_counts_as_in_flight',
    (v_list->>'in_flight')::int = 0
      and jsonb_array_length(v_list->'ids') = 0,
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(v_user_legacy, null, '{}');
  perform public.ultra_grant_notice_expect(
    'legacy_never_counts_as_in_flight',
    (v_list->>'in_flight')::int = 0
      and jsonb_array_length(v_list->'ids') = 0,
    v_list::text
  );

  reset role;

  update public.ultra_grant_notices
  set mail_claimed_at = now() - interval '3 minutes'
  where entitlement_id in (v_sending, v_claimed);

  set role service_role;
  v_list := public.list_open_ultra_grant_mails(v_user_sending, null, '{}');
  perform public.ultra_grant_notice_expect(
    'stale_sending_returns_to_ids',
    (v_list->>'in_flight')::int = 0
      and (v_list->>'remaining')::int = 1
      and (v_list->'ids' ? v_sending::text),
    v_list::text
  );

  v_list := public.list_open_ultra_grant_mails(v_user_claimed, null, '{}');
  perform public.ultra_grant_notice_expect(
    'stale_claimed_returns_to_ids',
    (v_list->>'in_flight')::int = 0
      and (v_list->>'remaining')::int = 1
      and (v_list->'ids' ? v_claimed::text),
    v_list::text
  );
  reset role;
end;
$$;

-- Never-tried rows come before failed rows; older failures come first.
do $$
declare
  v_group uuid := '44444444-4444-4444-8444-444444444444';
  v_failed_old uuid;
  v_failed_new uuid;
  v_fresh_a uuid;
  v_fresh_b uuid;
  v_list jsonb;
begin
  insert into auth.users (id, email) values
    ('13131313-1313-1313-1313-000000000001', 'order1@example.test'),
    ('13131313-1313-1313-1313-000000000002', 'order2@example.test'),
    ('13131313-1313-1313-1313-000000000003', 'order3@example.test'),
    ('13131313-1313-1313-1313-000000000004', 'order4@example.test')
  on conflict (id) do nothing;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    '13131313-1313-1313-1313-000000000001', null, 'ultra', 'test_group', v_group::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_failed_old;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    '13131313-1313-1313-1313-000000000002', null, 'ultra', 'test_group', v_group::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_failed_new;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    '13131313-1313-1313-1313-000000000003', null, 'ultra', 'test_group', v_group::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_fresh_a;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    '13131313-1313-1313-1313-000000000004', null, 'ultra', 'test_group', v_group::text,
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_fresh_b;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_last_attempt_at
  )
  select e.id, e.starts_at, e.user_id, 'failed', now() - interval '2 hours'
  from public.user_entitlements e where e.id = v_failed_old;

  insert into public.ultra_grant_notices (
    entitlement_id, grant_starts_at, user_id, mail_status, mail_last_attempt_at
  )
  select e.id, e.starts_at, e.user_id, 'failed', now() - interval '10 minutes'
  from public.user_entitlements e where e.id = v_failed_new;

  set role service_role;
  v_list := public.list_open_ultra_grant_mails(null, v_group, '{}');
  perform public.ultra_grant_notice_expect(
    'list_open_never_tried_before_failed',
    (v_list->'ids'->>0) in (v_fresh_a::text, v_fresh_b::text)
      and (v_list->'ids'->>1) in (v_fresh_a::text, v_fresh_b::text)
      and (v_list->'ids'->>2) = v_failed_old::text
      and (v_list->'ids'->>3) = v_failed_new::text
      and (v_list->>'untried')::int = 2,
    v_list::text
  );
  reset role;
end;
$$;

-- Missing email records the attempt and does not stay untried.
do $$
declare
  v_id uuid;
  v_claim jsonb;
  v_status text;
  v_attempt timestamptz;
begin
  insert into auth.users (id, email)
  values ('14141414-1414-1414-1414-000000000001', null)
  on conflict (id) do nothing;

  insert into public.user_entitlements (
    user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
  ) values (
    '14141414-1414-1414-1414-000000000001',
    null, 'ultra', 'admin_grant', '14141414-1414-1414-1414-000000000001',
    now() - interval '1 hour', now() + interval '10 days'
  ) returning id into v_id;

  set role service_role;
  v_claim := public.claim_ultra_grant_mail(v_id);
  reset role;

  select n.mail_status, n.mail_last_attempt_at
  into v_status, v_attempt
  from public.ultra_grant_notices n
  where n.entitlement_id = v_id;

  perform public.ultra_grant_notice_expect(
    'missing_email_records_failed_attempt',
    (v_claim->>'ok')::boolean is not true
      and v_claim->>'reason' = 'no_email'
      and v_status = 'failed'
      and v_attempt is not null,
    format('claim=%s status=%s attempt=%s', v_claim, v_status, v_attempt)
  );
end;
$$;
