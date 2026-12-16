#!/usr/bin/env bash
# P7-MIG-01 — ephemeral PostgreSQL: expand migration on empty + seeded org fixture.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

MIGRATION_NAME="20261216120000_master_dashboard_historical_p7_pr1_expand"
TEMP_DB="md_hist_p7_pr1_${RANDOM}_$(date +%s)"
ORG_ID="00000000-0000-4000-8000-p7pr1fixture"

log() { printf '[master-dashboard-historical-p7-pr1-migration] %s\n' "$*"; }

parse_database_url() {
  if [[ -z "${DATABASE_URL:-}" ]]; then
    MD_HIST_PG_HOST="${MD_HIST_PG_HOST:-127.0.0.1}"
    MD_HIST_PG_PORT="${MD_HIST_PG_PORT:-5432}"
    MD_HIST_PG_USER="${MD_HIST_PG_USER:-synqdrive}"
    MD_HIST_PG_PASSWORD="${MD_HIST_PG_PASSWORD:-synqdrive}"
    return 0
  fi
  local base="${DATABASE_URL%%\?*}"
  local rest="${base#postgresql://}"
  local userpass="${rest%%@*}"
  local hostdb="${rest#*@}"
  local hostport="${hostdb%%/*}"
  MD_HIST_PG_USER="${userpass%%:*}"
  MD_HIST_PG_PASSWORD="${userpass#*:}"
  MD_HIST_PG_HOST="${hostport%%:*}"
  MD_HIST_PG_PORT="${hostport#*:}"
}

parse_database_url
export PGPASSWORD="${MD_HIST_PG_PASSWORD}"

ADMIN_URL="postgresql://${MD_HIST_PG_USER}:${MD_HIST_PG_PASSWORD}@${MD_HIST_PG_HOST}:${MD_HIST_PG_PORT}/postgres"
MIGRATION_DATABASE_URL="postgresql://${MD_HIST_PG_USER}:${MD_HIST_PG_PASSWORD}@${MD_HIST_PG_HOST}:${MD_HIST_PG_PORT}/${TEMP_DB}?schema=public"
PSQL_URL="postgresql://${MD_HIST_PG_USER}:${MD_HIST_PG_PASSWORD}@${MD_HIST_PG_HOST}:${MD_HIST_PG_PORT}/${TEMP_DB}"

psql_atc() {
  psql "${PSQL_URL}" -v ON_ERROR_STOP=1 -tAc "$1"
}

cleanup_ephemeral_db() {
  psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEMP_DB}' AND pid <> pg_backend_pid();" \
    >/dev/null 2>&1 || true
  psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"${TEMP_DB}\";" >/dev/null 2>&1 || true
}

trap cleanup_ephemeral_db EXIT

log "Creating ephemeral database ${TEMP_DB}"
psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${TEMP_DB}\";"

log "migrate deploy (empty database)"
DATABASE_URL="${MIGRATION_DATABASE_URL}" \
  PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 \
  bash scripts/test/prisma-migrate-deploy-resilient.sh

applied_count="$(psql_atc "SELECT COUNT(*)::text FROM _prisma_migrations WHERE migration_name = '${MIGRATION_NAME}' AND finished_at IS NOT NULL;")"
applied_count="$(echo "${applied_count}" | tr -d '[:space:]')"
if [[ "${applied_count}" != "1" ]]; then
  echo "Expected migration ${MIGRATION_NAME} applied once, got: ${applied_count}" >&2
  exit 1
fi

table_exists="$(psql_atc "SELECT COUNT(*)::text FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'platform_dashboard_historical_fact';")"
if [[ "$(echo "${table_exists}" | tr -d '[:space:]')" != "1" ]]; then
  echo "platform_dashboard_historical_fact table missing after migrate" >&2
  exit 1
fi

log "Seeding minimal organization fixture"
psql "${PSQL_URL}" -v ON_ERROR_STOP=1 <<SQL
INSERT INTO organizations (id, company_name, business_type, status, created_at, updated_at)
VALUES (
  '${ORG_ID}',
  'P7 PR1 migration fixture org',
  'RENTAL',
  'ACTIVE',
  NOW(),
  NOW()
) ON CONFLICT (id) DO NOTHING;
SQL

log "Append-only insert smoke (seeded database)"
psql "${PSQL_URL}" -v ON_ERROR_STOP=1 <<SQL
INSERT INTO platform_dashboard_historical_fact (
  id, organization_id, fact_type, subject_id, observed_at_utc, reporting_time_zone, value_json
) VALUES (
  '11111111-1111-4111-8111-111111111111',
  '${ORG_ID}',
  'platform.test.metric',
  'subject:p7-pr1',
  '2026-12-16T00:00:00.000Z',
  'Europe/Berlin',
  '{"n":1}'::jsonb
);
SQL

row_count="$(psql_atc "SELECT COUNT(*)::text FROM platform_dashboard_historical_fact WHERE organization_id = '${ORG_ID}';")"
if [[ "$(echo "${row_count}" | tr -d '[:space:]')" != "1" ]]; then
  echo "Expected one historical fact row after seeded insert" >&2
  exit 1
fi

log "P7-MIG-01 PASS (empty + seeded ephemeral databases)"