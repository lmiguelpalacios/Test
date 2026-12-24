/**
 * Isolated local Postgres tests for Ultra grant notice + mail claim.
 * Never talks to nordlicht-handels, TrueFuel, or production.
 */
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, chmodSync } from 'node:fs'
import { resolve } from 'node:path'

const DB = 'fibuflow_ultra_notice_iso'

function psql(sql, db = DB) {
  return execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-d', db, '-Atq', '-c', sql],
    { encoding: 'utf8' },
  ).trim()
}

function psqlFile(path, db = DB) {
  execFileSync(
    'sudo',
    ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', path],
    { encoding: 'utf8' },
  )
}

function copyForPsql(rel) {
  const src = resolve(process.cwd(), rel)
  const dest = `/tmp/${rel.replaceAll('/', '_')}`
  copyFileSync(src, dest)
  chmodSync(dest, 0o644)
  return dest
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

  const files = [
    'supabase/sql/local_review/00_bootstrap_stubs.sql',
    'supabase/migrations/20261012120000_nordlicht_schema_v1.sql',
    'supabase/migrations/20261012120100_nordlicht_rls_v1.sql',
    'supabase/migrations/20261013140000_nordlicht_grants_v1.sql',
    'supabase/migrations/20261218120000_entitlements_v1.sql',
    'supabase/migrations/20261218130000_stripe_entitlements.sql',
    'supabase/migrations/20261218140000_test_groups.sql',
    'supabase/migrations/20261218150000_private_referral.sql',
    'supabase/migrations/20261218160000_school_contact.sql',
    'supabase/migrations/20261218170000_school_referral.sql',
    'supabase/migrations/20261221000000_harden_rpc_privileges.sql',
    'supabase/migrations/20261221010000_admin_test_groups.sql',
    'supabase/migrations/20261223160000_admin_ultra_unlock.sql',
  ]
  for (const file of files) {
    psqlFile(copyForPsql(file))
  }
}

function applyNoticeMigrationTwice() {
  const path = copyForPsql(
    'supabase/migrations/20261224120000_ultra_grant_notice.sql',
  )
  psqlFile(path)
  psqlFile(path)
}

function runTests() {
  psqlFile(copyForPsql('supabase/tests/98_ultra_grant_notice.sql'))
  const rows = psql(
    "select case_id || '|' || ok::text || '|' || detail from public.ultra_grant_notice_test_results order by seq",
  )
  const lines = rows.split('\n').map((line) => line.trim()).filter(Boolean)
  let failed = 0
  for (const line of lines) {
    const [caseId, ok, ...rest] = line.split('|')
    const passed = ok === 't' || ok === 'true'
    if (!passed) failed += 1
    console.log(`${passed ? 'PASS' : 'FAIL'} ${caseId} ${rest.join('|')}`)
  }
  const total = lines.length
  console.log(`passed=${total - failed} failed=${failed} total=${total}`)
  if (failed > 0 || total === 0) {
    throw new Error(`ultra grant notice SQL tests failed (${failed}/${total})`)
  }
}

function psqlAsync(sql) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'sudo',
      ['-u', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-d', DB, '-Atq', '-c', sql],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('close', (code) => {
      if (code === 0) resolve(stdout.trim())
      else reject(new Error(stderr || stdout || `psql exited ${code}`))
    })
  })
}

async function runMarkSeenClaimLockTest() {
  const userId = '15151515-1515-1515-1515-000000000001'
  psql(`
    insert into auth.users (id, email)
    values ('${userId}', 'lock-order@example.test')
    on conflict (id) do nothing;
  `)
  const entitlementId = psql(`
    insert into public.user_entitlements (
      user_id, organization_id, plan_id, source, source_ref, starts_at, ends_at
    ) values (
      '${userId}', null, 'ultra', 'admin_grant', '${userId}',
      now() - interval '1 hour', now() + interval '10 days'
    ) returning id;
  `)
  const startsAt = psql(`
    select starts_at::text from public.user_entitlements where id = '${entitlementId}';
  `)

  const holder = psqlAsync(`
    begin;
    select id from public.user_entitlements where id = '${entitlementId}' for update;
    select pg_sleep(2);
    select public._ultra_grant_notice_lock('${entitlementId}'::uuid, '${startsAt}'::timestamptz);
    commit;
  `)

  await new Promise((resolve) => setTimeout(resolve, 400))
  const marker = psqlAsync(`
    select set_config('request.jwt.claim.sub', '${userId}', false);
    set role authenticated;
    select public.mark_ultra_grant_notices_seen(
      jsonb_build_array(jsonb_build_object(
        'entitlement_id', '${entitlementId}',
        'grant_starts_at', '${startsAt}'
      ))
    );
  `)

  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('mark_seen vs claim lock test timed out')), 8000)
  })

  try {
    await Promise.race([Promise.all([holder, marker]), timeout])
    console.log('PASS mark_seen_vs_claim_lock_order')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`mark_seen vs claim lock test failed: ${message}`)
  }
}

setup()
applyNoticeMigrationTwice()
runTests()
await runMarkSeenClaimLockTest()
console.log('All ultra grant notice SQL cases passed.')
