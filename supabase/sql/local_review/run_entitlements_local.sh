#!/usr/bin/env bash
# Isolated local PostgreSQL tests for Migration A (entitlements).
# Never touches nordlicht-handels, TrueFuel, or any remote DB.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DB_NAME="${NORDLICHT_ENTITLEMENTS_DB:-nordlicht_entitlements_local}"
OUT_DIR="${ROOT}/supabase/sql/local_review/out"
mkdir -p "$OUT_DIR"

export PGHOST="${PGHOST:-/var/run/postgresql}"
export PGUSER="${PGUSER:-postgres}"

psql_super() {
  if [[ "$(id -u)" -eq 0 ]] || sudo -n -u postgres true 2>/dev/null; then
    sudo -u postgres psql "$@"
  else
    psql -U postgres "$@"
  fi
}

echo "==> Recreate database ${DB_NAME}"
psql_super -v ON_ERROR_STOP=1 -c "select pg_terminate_backend(pid) from pg_stat_activity where datname = '${DB_NAME}' and pid <> pg_backend_pid();" >/dev/null 2>&1 || true
psql_super -v ON_ERROR_STOP=1 -c "drop database if exists ${DB_NAME};"
psql_super -v ON_ERROR_STOP=1 -c "create database ${DB_NAME};"

run_sql() {
  local file="$1"
  local label="$2"
  echo "==> ${label}: ${file}"
  psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" -f "$file" \
    >"${OUT_DIR}/${label}.stdout" 2>"${OUT_DIR}/${label}.stderr"
  echo "OK: ${label}"
}

run_sql "${ROOT}/supabase/sql/local_review/00_bootstrap_stubs.sql" "ent_01_bootstrap"
run_sql "${ROOT}/supabase/migrations/20261012120000_nordlicht_schema_v1.sql" "ent_02_schema"
run_sql "${ROOT}/supabase/migrations/20261012120100_nordlicht_rls_v1.sql" "ent_03_rls"
run_sql "${ROOT}/supabase/migrations/20261013140000_nordlicht_grants_v1.sql" "ent_04_grants"
run_sql "${ROOT}/supabase/migrations/20261218120000_entitlements_v1.sql" "ent_05_entitlements"

echo "==> Sequential entitlement tests"
psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" \
  -f "${ROOT}/supabase/sql/local_review/40_entitlements_tests.sql" \
  >"${OUT_DIR}/ent_06_tests.stdout" 2>"${OUT_DIR}/ent_06_tests.stderr"

# ---------------------------------------------------------------------------
# 12 parallel Free claims — two concurrent first claims, same category
# ---------------------------------------------------------------------------
echo "==> 12 parallel Free claims"
psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" <<'SQL'
insert into auth.users (id, email)
values ('ffffffff-ffff-ffff-ffff-fffffffffff1', 'user-race@example.test')
on conflict (id) do nothing;
insert into public.profiles (id, display_name)
values ('ffffffff-ffff-ffff-ffff-fffffffffff1', 'user-race')
on conflict (id) do nothing;
SQL

psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" -c \
  "select set_config('request.jwt.claim.sub', 'ffffffff-ffff-ffff-ffff-fffffffffff1', false); set role authenticated; select public.create_organization('Ent Org Race', 'ent-org-race');" \
  >/dev/null

ORG_RACE="$(psql_super -d "$DB_NAME" -At -c "select id from public.organizations where slug = 'ent-org-race';")"

parallel_claim() {
  local label="$1"
  local task="$2"
  psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" -At \
    -v org="$ORG_RACE" -v task="$task" <<'SQL' \
    >"${OUT_DIR}/${label}.stdout" 2>"${OUT_DIR}/${label}.stderr"
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-ffff-ffff-fffffffffff1', false);
set role authenticated;
select public.claim_free_catalog_task(:'org'::uuid, 'parallel-cat', :'task');
SQL
}

set +e
parallel_claim "ent_12a_parallel" "race-task-a" &
PID_A=$!
parallel_claim "ent_12b_parallel" "race-task-b" &
PID_B=$!
wait "$PID_A"
EC_A=$?
wait "$PID_B"
EC_B=$?
set -e

OUT_A="$(tr -d '\r' <"${OUT_DIR}/ent_12a_parallel.stdout" | tail -n 1)"
OUT_B="$(tr -d '\r' <"${OUT_DIR}/ent_12b_parallel.stdout" | tail -n 1)"
ERR_A="$(cat "${OUT_DIR}/ent_12a_parallel.stderr")"
ERR_B="$(cat "${OUT_DIR}/ent_12b_parallel.stderr")"

UNIQUE_HIT=0
if grep -qiE 'unique|duplicate key' <<<"$ERR_A$ERR_B$OUT_A$OUT_B"; then
  UNIQUE_HIT=1
fi

ROW_COUNT="$(psql_super -d "$DB_NAME" -At -c \
  "select count(*) from public.free_catalog_opens where user_id = 'ffffffff-ffff-ffff-ffff-fffffffffff1' and category_id = 'parallel-cat';")"

ALLOWED_A="$(python3 -c "import json,sys; d=json.loads(sys.argv[1]); print('1' if d.get('allowed') else '0')" "$OUT_A" 2>/dev/null || echo parse_fail)"
ALLOWED_B="$(python3 -c "import json,sys; d=json.loads(sys.argv[1]); print('1' if d.get('allowed') else '0')" "$OUT_B" 2>/dev/null || echo parse_fail)"

PARALLEL_OK=0
if [[ "$EC_A" -eq 0 && "$EC_B" -eq 0 && "$UNIQUE_HIT" -eq 0 && "$ROW_COUNT" == "1" ]]; then
  if [[ "$ALLOWED_A$ALLOWED_B" == "10" || "$ALLOWED_A$ALLOWED_B" == "01" ]]; then
    PARALLEL_OK=1
  fi
fi

psql_super -v ON_ERROR_STOP=1 -d "$DB_NAME" -c \
  "insert into public.entitlement_test_results (case_id, ok, detail) values (
    '12_parallel_free_claims',
    ${PARALLEL_OK} = 1,
    format('ec_a=%s ec_b=%s unique_hit=%s rows=%s a=%s b=%s out_a=%s out_b=%s',
      ${EC_A}, ${EC_B}, ${UNIQUE_HIT}, '${ROW_COUNT}', '${ALLOWED_A}', '${ALLOWED_B}',
      \$q\$${OUT_A}\$q\$, \$q\$${OUT_B}\$q\$)
  );"

echo "==> Results"
psql_super -d "$DB_NAME" -c \
  "select case_id, ok, detail from public.entitlement_test_results order by seq;" \
  | tee "${OUT_DIR}/entitlements_results.txt"

FAILED="$(psql_super -d "$DB_NAME" -At -c "select count(*) from public.entitlement_test_results where not ok;")"
PASSED="$(psql_super -d "$DB_NAME" -At -c "select count(*) from public.entitlement_test_results where ok;")"
TOTAL="$(psql_super -d "$DB_NAME" -At -c "select count(*) from public.entitlement_test_results;")"
echo "passed=${PASSED} failed=${FAILED} total=${TOTAL}" | tee "${OUT_DIR}/entitlements_counts.txt"

if [[ "$FAILED" != "0" ]]; then
  echo "FAILED: ${FAILED} entitlement case(s)" >&2
  exit 1
fi
echo "All entitlement cases passed."
