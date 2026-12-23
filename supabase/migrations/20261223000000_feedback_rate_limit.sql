-- Shared, atomic feedback rate limiting for Cloudflare Pages isolates.
-- Invoked only via service_role from /api/feedback. Never grant to anon/authenticated.

create table public.feedback_rate_limits (
  id bigserial primary key,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  constraint feedback_rate_limits_ip_hash_len
    check (char_length(ip_hash) > 0 and char_length(ip_hash) <= 128)
);

create index feedback_rate_limits_ip_hash_created_idx
  on public.feedback_rate_limits (ip_hash, created_at);

alter table public.feedback_rate_limits enable row level security;
-- Zero client policies: service_role bypasses RLS; anon/authenticated have no access.

comment on table public.feedback_rate_limits is
  'Feedback form IP rate-limit hits (hashed). Written only via consume_feedback_rate_limit (service_role).';

create or replace function public.consume_feedback_rate_limit(
  p_ip_hash text,
  p_window_seconds integer default 3600,
  p_max_hits integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hash text := nullif(lower(trim(coalesce(p_ip_hash, ''))), '');
  v_window integer := greatest(coalesce(p_window_seconds, 3600), 1);
  v_max integer := greatest(coalesce(p_max_hits, 5), 1);
  v_count integer := 0;
  v_oldest timestamptz;
  v_retry integer := 1;
begin
  if v_hash is null then
    return jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', 1,
      'remaining', 0
    );
  end if;

  -- Serialize concurrent hits for the same IP hash within this transaction.
  perform pg_advisory_xact_lock(hashtext(v_hash));

  delete from public.feedback_rate_limits
  where ip_hash = v_hash
    and created_at < now() - make_interval(secs => v_window);

  select count(*), min(created_at)
    into v_count, v_oldest
  from public.feedback_rate_limits
  where ip_hash = v_hash;

  if v_count >= v_max then
    v_retry := greatest(
      1,
      ceil(
        extract(
          epoch from (
            (v_oldest + make_interval(secs => v_window)) - now()
          )
        )
      )::integer
    );
    return jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', v_retry,
      'remaining', 0
    );
  end if;

  insert into public.feedback_rate_limits (ip_hash)
  values (v_hash);

  return jsonb_build_object(
    'allowed', true,
    'retry_after_seconds', 0,
    'remaining', greatest(v_max - v_count - 1, 0)
  );
end;
$$;

revoke all on table public.feedback_rate_limits from public, anon, authenticated;
revoke all on function public.consume_feedback_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_feedback_rate_limit(text, integer, integer)
  to service_role;
