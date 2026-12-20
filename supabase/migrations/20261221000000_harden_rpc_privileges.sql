-- Harden RPC execute privileges and pin search_path on FibuFlow helper functions.
-- Supabase grants EXECUTE on new public functions to authenticated/anon by default;
-- revoking only FROM PUBLIC/anon leaves authenticated able to invoke internal helpers directly.

-- 1. Lock down internal helper functions (_*) so neither anon nor authenticated can call them directly.
REVOKE ALL ON FUNCTION public._grant_test_group_ultra(uuid, uuid, uuid, timestamp with time zone, timestamp with time zone) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._referral_audit(text, uuid, uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._referral_generate_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._school_referral_audit(uuid, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._school_referral_ensure_for_contact(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._school_referral_refresh_eligibility(uuid) FROM PUBLIC, anon, authenticated;

-- 2. Enforce service_role-only execution on server-side RPCs (idempotent across environments).
REVOKE ALL ON FUNCTION public.try_complete_referral_reward(uuid, text, text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_complete_referral_reward(uuid, text, text, boolean, text) TO service_role;

REVOKE ALL ON FUNCTION public.revoke_referral_reward_for_purchase(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_referral_reward_for_purchase(text, text) TO service_role;

REVOKE ALL ON FUNCTION public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_school_contact(text, text, text, text, text, text, text, text, text, text, integer, text, text, text, uuid) TO service_role;

-- 3. Pin search_path on all new helper functions lacking an explicit search_path.
ALTER FUNCTION public._referral_generate_code() SET search_path = public, pg_temp;
ALTER FUNCTION public.referral_ultra_duration() SET search_path = public, pg_temp;
ALTER FUNCTION public.school_contact_global_rate_limit() SET search_path = public, pg_temp;
ALTER FUNCTION public.school_contact_ip_rate_limit() SET search_path = public, pg_temp;
ALTER FUNCTION public.school_contact_rate_window() SET search_path = public, pg_temp;
ALTER FUNCTION public.test_group_ultra_duration() SET search_path = public, pg_temp;
