-- Isolated local tests for PR9 private referral.
-- Never against nordlicht-handels / TrueFuel / production.
-- Covers: attribution, no self-referral, duplicate/conflict attribution,
-- reward grant with source=referral isolation, refund revoke + re-reward
-- block, and RLS/permission enforcement.

drop table if exists public.private_referral_test_results;
create table public.private_referral_test_results (
  seq serial primary key,
  case_id text not null,
  ok boolean not null,
  detail text not null
);

create or replace function public.private_referral_expect(
  p_case text,
  p_ok boolean,
  p_detail text
)
returns void
language sql
as $$
  insert into public.private_referral_test_results (case_id, ok, detail)
  values (p_case, p_ok, p_detail);
$$;

truncate auth.users cascade;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'referrer@example.test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'referred@example.test'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc1', 'other@example.test');

insert into public.profiles (id, display_name)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- Existing Stripe Flow for the referred user must survive referral revoke.
insert into public.user_entitlements (
  user_id, plan_id, source, source_ref, starts_at, ends_at
) values (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  'flow',
  'stripe',
  'pi_referred_flow',
  now(),
  null
);

select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false);
set role authenticated;
select public.ensure_my_referral_code();
reset role;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', false);
set role authenticated;
select public.ensure_my_referral_code();
reset role;

do $$
declare
  v_referrer uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_referred uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_other uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_code text;
  v_self text;
  v_result jsonb;
  v_count int;
  v_status text;
  v_source text;
  v_stripe int;
  v_denied boolean;
begin
  select code into v_code from public.referral_codes where user_id = v_referrer;
  select code into v_self from public.referral_codes where user_id = v_referred;

  perform set_config('request.jwt.claim.sub', v_referred::text, false);
  set local role authenticated;

  v_result := public.attribute_referral(v_self);
  perform public.private_referral_expect(
    'no_self_referral',
    coalesce(v_result->>'ok', 'true') = 'false'
      and v_result->>'reason' = 'self_referral',
    format('self-referral result = %s', v_result)
  );

  v_result := public.attribute_referral(v_code);
  perform public.private_referral_expect(
    'attribution_pending',
    v_result->>'ok' = 'true'
      and v_result->>'reason' = 'attributed'
      and v_result->>'status' = 'pending',
    format('first attribution = %s', v_result)
  );

  -- Duplicate / concurrent-style second call must be idempotent.
  v_result := public.attribute_referral(v_code);
  select count(*) into v_count
  from public.referral_attributions
  where referred_user_id = v_referred;
  perform public.private_referral_expect(
    'duplicate_attribution_idempotent',
    v_result->>'ok' = 'true'
      and v_result->>'reason' = 'already_attributed'
      and v_count = 1,
    format('second attribution = %s rows = %s', v_result, v_count)
  );

  -- Simulate the ON CONFLICT path: row already present, RPC re-reads.
  v_result := public.attribute_referral(v_code);
  perform public.private_referral_expect(
    'conflict_reread_existing',
    v_result->>'reason' = 'already_attributed',
    format('conflict re-read = %s', v_result)
  );

  reset role;

  v_result := public.try_complete_referral_reward(
    v_referred, 'flow', 'pi_referred_flow', false
  );
  select status into v_status
  from public.referral_attributions
  where referred_user_id = v_referred;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_referrer
    and e.source = 'referral'
    and e.plan_id = 'ultra'
    and e.revoked_at is null;
  select e.source into v_source
  from public.user_entitlements e
  where e.user_id = v_referrer
    and e.source = 'referral'
    and e.revoked_at is null
  limit 1;
  perform public.private_referral_expect(
    'reward_grant_source_referral',
    v_result->>'ok' = 'true'
      and v_result->>'reason' = 'reward_granted'
      and v_status = 'rewarded'
      and v_count = 1
      and v_source = 'referral',
    format('reward = %s status = %s referral_rows = %s source = %s',
      v_result, v_status, v_count, v_source)
  );

  v_result := public.try_complete_referral_reward(
    v_referred, 'flow', 'pi_referred_flow', false
  );
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_referrer
    and e.source = 'referral'
    and e.plan_id = 'ultra';
  perform public.private_referral_expect(
    'reward_idempotent_one_grant',
    v_result->>'reason' = 'already_rewarded' and v_count = 1,
    format('second reward = %s referral_rows = %s', v_result, v_count)
  );

  v_result := public.try_complete_referral_reward(
    v_referred, 'ultra', 'sub_renew', true
  );
  perform public.private_referral_expect(
    'renewal_does_not_reward',
    v_result->>'reason' = 'ignored_renewal',
    format('renewal = %s', v_result)
  );

  -- Match by payment_intent even when qualifying_source_ref was the sub id
  -- (Ultra Charge.refunded exposes pi_…, not subscription).
  update public.referral_attributions
  set
    qualifying_source_ref = 'sub_ultra_qualifying',
    qualifying_payment_intent_id = 'pi_ultra_initial'
  where referred_user_id = v_referred;

  v_result := public.revoke_referral_reward_for_purchase(
    null,
    'pi_ultra_initial'
  );
  select status into v_status
  from public.referral_attributions
  where referred_user_id = v_referred;
  select count(*) into v_count
  from public.user_entitlements e
  where e.user_id = v_referrer
    and e.source = 'referral'
    and e.revoked_at is null;
  select count(*) into v_stripe
  from public.user_entitlements e
  where e.user_id = v_referred
    and e.source = 'stripe'
    and e.source_ref = 'pi_referred_flow'
    and e.revoked_at is null;
  perform public.private_referral_expect(
    'refund_revokes_via_payment_intent',
    v_result->>'ok' = 'true'
      and v_result->>'reason' = 'reward_revoked'
      and v_status = 'revoked'
      and v_count = 0
      and v_stripe = 1,
    format('revoke = %s status = %s active_referral = %s stripe = %s',
      v_result, v_status, v_count, v_stripe)
  );

  v_result := public.try_complete_referral_reward(
    v_referred, 'ultra', 'sub_after_refund', false
  );
  perform public.private_referral_expect(
    're_reward_blocked_after_revoke',
    v_result->>'reason' = 'blocked_or_revoked',
    format('re-reward = %s', v_result)
  );

  -- RLS: other user cannot read referrer code / attribution.
  perform set_config('request.jwt.claim.sub', v_other::text, false);
  set local role authenticated;
  select count(*) into v_count from public.referral_codes where user_id = v_referrer;
  perform public.private_referral_expect(
    'rls_hides_foreign_code',
    v_count = 0,
    format('other sees referrer codes = %s', v_count)
  );
  select count(*) into v_count
  from public.referral_attributions
  where referred_user_id = v_referred;
  perform public.private_referral_expect(
    'rls_hides_foreign_attribution',
    v_count = 0,
    format('other sees attribution = %s', v_count)
  );

  v_denied := false;
  begin
    perform public.try_complete_referral_reward(
      v_referred, 'flow', 'pi_auth_denied', false
    );
  exception
    when insufficient_privilege then
      v_denied := true;
    when others then
      v_denied := sqlstate = '42501';
  end;
  perform public.private_referral_expect(
    'authenticated_cannot_complete_reward',
    v_denied,
    format('authenticated reward denied = %s', v_denied)
  );
  reset role;

  set local role anon;
  v_denied := false;
  begin
    perform public.attribute_referral(v_code);
  exception
    when insufficient_privilege then
      v_denied := true;
    when others then
      v_denied := sqlstate = '42501';
  end;
  perform public.private_referral_expect(
    'anon_cannot_attribute',
    v_denied,
    format('anon attribute denied = %s', v_denied)
  );
  reset role;
end;
$$;

-- Expect: 0 failed rows
select case_id, ok, detail
from public.private_referral_test_results
where ok is not true;
