/**
 * Isolated local Postgres tests for Migration B (never talks to remote handels).
 * Requires: local PostgreSQL + sudo -u postgres.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, copyFileSync, chmodSync } from 'node:fs'
import { resolve } from 'node:path'

const DB = 'fibuflow_mig_b_iso'
const USER = 'b73def7d-2479-4e49-b45f-73cc26807dc9'

function psql(sql, db = DB) {
  return execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-d', db, '-At', '-c', sql],
    { encoding: 'utf8' },
  ).trim()
}

function psqlFile(path) {
  execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-d', DB, '-f', path],
    { encoding: 'utf8' },
  )
}

function lastLine(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  return lines[lines.length - 1] ?? ''
}

function asRole(role, sql) {
  return lastLine(psql(`set role ${role}; ${sql}`))
}

function assert(cond, message) {
  if (!cond) throw new Error(message)
}

function setup() {
  execFileSync('sudo', ['-u', 'postgres', 'psql', '-c', 'select 1'], {
    encoding: 'utf8',
  })
  execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-c', `drop database if exists ${DB};`],
    { encoding: 'utf8' },
  )
  execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-c', `create database ${DB};`],
    { encoding: 'utf8' },
  )

  psql(`
    do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
    do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
    grant usage on schema public to anon, authenticated, service_role;
    create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key);
    create or replace function auth.uid() returns uuid
      language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table if not exists public.organizations (id uuid primary key);
    create or replace function public.is_org_member(p_org_id uuid) returns boolean
      language sql stable as $$ select true $$;
    insert into auth.users (id) values ('${USER}') on conflict do nothing;
  `)

  const root = process.cwd()
  const a = resolve(root, 'supabase/migrations/20261218120000_entitlements_v1.sql')
  const b = resolve(root, 'supabase/migrations/20261218130000_stripe_entitlements.sql')
  copyFileSync(a, '/tmp/fibuflow_entitlements_v1.sql')
  copyFileSync(b, '/tmp/fibuflow_stripe_entitlements.sql')
  chmodSync('/tmp/fibuflow_entitlements_v1.sql', 0o644)
  chmodSync('/tmp/fibuflow_stripe_entitlements.sql', 0o644)
  psqlFile('/tmp/fibuflow_entitlements_v1.sql')
  psqlFile('/tmp/fibuflow_stripe_entitlements.sql')
}

function teardown() {
  try {
    execFileSync(
      'sudo',
      ['-u', 'postgres', 'psql', '-c', `drop database if exists ${DB};`],
      { encoding: 'utf8' },
    )
  } catch {
    // isolated cleanup best-effort
  }
}

const results = []

function run(name, fn) {
  try {
    fn()
    results.push({ name, pass: true })
    console.log(`PASS  ${name}`)
  } catch (error) {
    results.push({ name, pass: false, error: String(error) })
    console.error(`FAIL  ${name}`)
    console.error(error)
  }
}

setup()
try {
  run('test 9: service_role INSERT/SELECT/UPDATE user_entitlements', () => {
    asRole(
      'service_role',
      `insert into public.user_entitlements (user_id, plan_id, source, source_ref)
       values ('${USER}', 'flow', 'stripe', 'pi_sql_1');`,
    )
    const plan = asRole(
      'service_role',
      `select plan_id from public.user_entitlements where source_ref = 'pi_sql_1';`,
    )
    assert(plan === 'flow', `expected flow, got ${plan}`)
    asRole(
      'service_role',
      `update public.user_entitlements set revoked_at = now() where source_ref = 'pi_sql_1';`,
    )
    const revoked = asRole(
      'service_role',
      `select revoked_at is not null from public.user_entitlements where source_ref = 'pi_sql_1';`,
    )
    assert(revoked === 't', `expected revoked, got ${revoked}`)
  })

  run('test 9b: authenticated cannot INSERT entitlements', () => {
    let threw = false
    try {
      asRole(
        'authenticated',
        `insert into public.user_entitlements (user_id, plan_id, source, source_ref)
         values ('${USER}', 'ultra', 'stripe', 'pi_forged');`,
      )
    } catch {
      threw = true
    }
    assert(threw, 'authenticated insert should fail')
  })

  run('test 10: duplicate stripe_webhook_events.event_id rejected', () => {
    asRole(
      'service_role',
      `insert into public.stripe_webhook_events (event_id, event_type, status)
       values ('evt_sql_dup', 'checkout.session.completed', 'processed');`,
    )
    let threw = false
    try {
      asRole(
        'service_role',
        `insert into public.stripe_webhook_events (event_id, event_type, status)
         values ('evt_sql_dup', 'checkout.session.completed', 'processing');`,
      )
    } catch {
      threw = true
    }
    assert(threw, 'duplicate event_id should fail')
    const count = asRole(
      'service_role',
      `select count(*) from public.stripe_webhook_events where event_id = 'evt_sql_dup';`,
    )
    assert(count === '1', `expected 1 row, got ${count}`)
  })

  run('service_role explicit SELECT/INSERT/UPDATE on three tables', () => {
    const rows = psql(`
      select table_name || ':' || privilege_type
      from information_schema.role_table_grants
      where grantee = 'service_role'
        and table_schema = 'public'
        and table_name in ('user_entitlements', 'stripe_customers', 'stripe_webhook_events')
        and privilege_type in ('SELECT', 'INSERT', 'UPDATE')
      order by 1;
    `)
    const got = new Set(rows.split('\n').filter(Boolean))
    for (const table of [
      'user_entitlements',
      'stripe_customers',
      'stripe_webhook_events',
    ]) {
      for (const priv of ['SELECT', 'INSERT', 'UPDATE']) {
        assert(got.has(`${table}:${priv}`), `missing ${table}:${priv}`)
      }
    }
  })

  run('anon has no grants on stripe/entitlements tables', () => {
    const rows = psql(`
      select count(*) from information_schema.role_table_grants
      where grantee = 'anon'
        and table_schema = 'public'
        and table_name in ('user_entitlements', 'stripe_customers', 'stripe_webhook_events');
    `)
    assert(rows === '0', `anon grants=${rows}`)
  })

  run('B SQL has service_role grants and no DROP/TRUNCATE', () => {
    const sql = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/20261218130000_stripe_entitlements.sql'),
      'utf8',
    )
    assert(
      sql.includes(
        'grant select, insert, update on table public.user_entitlements to service_role',
      ),
      'missing user_entitlements grant',
    )
    assert(!/\bdrop table\b/i.test(sql), 'DROP TABLE present')
    assert(!/\btruncate\b/i.test(sql), 'TRUNCATE present')
  })
} finally {
  teardown()
}

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exit(1)
