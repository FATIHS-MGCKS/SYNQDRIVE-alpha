#!/usr/bin/env bash
# Vehicle onboarding registry lifecycle PostgreSQL CI gate (VO5A, VO5B, VO5B-AB1, VO5C-P1, VO5C-D4/D5, VO4.9).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

export VO5A_OFFBOARDING_PG=1
export VO5B_REGISTRY_BILLING_PG=1
export VO5B_AB1_REGISTRY_BILLING_PG=1
export VO5C_P1_OFFBOARD_PG=1
export VO5C_P4A_OFFBOARD_HTTP_PG=1
export VO5C_D4_D5_PG=1
export VO49_SOURCE_ADOPTION_PG=1
export V2B_HM_ONLY_CANONICAL_PG=1
export HM_P3A_REGISTER_CANONICAL_PG=1
export HM_P3B_EXCLUSIVITY_IDENTITY_PG=1
export HM_P3C_DISCONNECT_OFFBOARD_PG=1
export HM_P3D_LEGACY_UPGRADE_PG=1
export HM_P3E_REGRESSION_MATRIX_PG=1
export HM_P4E_DIMO_REGRESSION_MATRIX_PG=1
export HM_P5_CONNECTIVITY_PG=1
export HM_P7_COMMERCIAL_PG=1
export HM_P2B_WEBHOOK_DELIVERY_POSTGRES=1
export HM_P4B_CURRENT_STATE_PG=1
export V2B_PROVIDER_BILLING_PARITY_PG=1
export V2B_HM_CANONICAL_READINESS_OBSERVATION_PG=1

parse_database_url() {
  if [[ -z "${DATABASE_URL:-}" ]]; then
    VO5B_PG_HOST="${VO5B_PG_HOST:-127.0.0.1}"
    VO5B_PG_PORT="${VO5B_PG_PORT:-5432}"
    VO5B_PG_USER="${VO5B_PG_USER:-synqdrive}"
    VO5B_PG_PASSWORD="${VO5B_PG_PASSWORD:-synqdrive}"
    return 0
  fi
  local base="${DATABASE_URL%%\?*}"
  local rest="${base#postgresql://}"
  local userpass="${rest%%@*}"
  local hostdb="${rest#*@}"
  local hostport="${hostdb%%/*}"
  VO5B_PG_USER="${userpass%%:*}"
  VO5B_PG_PASSWORD="${userpass#*:}"
  VO5B_PG_HOST="${hostport%%:*}"
  VO5B_PG_PORT="${hostport#*:}"
}

parse_database_url
export PGPASSWORD="${VO5B_PG_PASSWORD}"
ADMIN_URL="postgresql://${VO5B_PG_USER}:${VO5B_PG_PASSWORD}@${VO5B_PG_HOST}:${VO5B_PG_PORT}/postgres"
INT_DB="vo5b_integration_${RANDOM}_$(date +%s)"
INT_DATABASE_URL="postgresql://${VO5B_PG_USER}:${VO5B_PG_PASSWORD}@${VO5B_PG_HOST}:${VO5B_PG_PORT}/${INT_DB}?schema=public"

cleanup_int_db() {
  psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${INT_DB}' AND pid <> pg_backend_pid();" \
    >/dev/null 2>&1 || true
  psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"${INT_DB}\";" >/dev/null 2>&1 || true
}
trap cleanup_int_db EXIT

psql "${ADMIN_URL}" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${INT_DB}\";"
export DATABASE_URL="${INT_DATABASE_URL}"

DATABASE_URL="${INT_DATABASE_URL}" PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 \
  bash scripts/test/prisma-migrate-deploy-resilient.sh
npm run test:vehicle-onboarding:vo5a:postgres
npm run test:vehicle-onboarding:vo5b:postgres
npm run test:vehicle-onboarding:vo5b-ab1:postgres
npm run test:vehicle-onboarding:vo5c-p1:postgres
npm run test:vehicle-onboarding:vo5c-p4a:offboard-http:postgres
npm run test:vehicle-onboarding:vo5c-d4-d5:postgres
npm run test:vehicle-onboarding:vo49:postgres
npm run test:vehicle-onboarding:v2b-hm-only-pg03:postgres
npm run test:high-mobility:p3a-register-canonical:postgres
npm run test:high-mobility:p3b-exclusivity-identity:postgres
npm run test:high-mobility:p3c-disconnect-offboard:postgres
npm run test:high-mobility:p3d-legacy-upgrade:postgres
npm run test:high-mobility:p3e-regression-matrix:unit
npm run test:high-mobility:p3e-regression-matrix:postgres
npm run test:high-mobility:p4a-mapping-contract:unit
npm run test:high-mobility:p4e-dimo-regression-matrix:unit
npm run test:high-mobility:p4e-dimo-regression-matrix:postgres
npm run test:high-mobility:p5-dimo-parity:unit
npm run test:high-mobility:p5-connectivity:unit
npm run test:high-mobility:p5-dimo-parity:postgres
npm run test:high-mobility:p5-connectivity:postgres
npm run test:high-mobility:p4b-current-state:postgres
bash "$(dirname "$0")/hm-p4c-clickhouse-history-ci.sh"
npm run test:high-mobility:p4d-retention-delete:postgres
bash "$(dirname "$0")/hm-p4d-clickhouse-delete-ci.sh"
npm run test:vehicle-onboarding:v2b-provider-billing-parity:postgres
npm run test:vehicle-onboarding:v2b-hm-readiness-observation:postgres
npm run test:high-mobility:p7-regression-matrix:unit
npm run test:high-mobility:p7-commercial:postgres
npm run test:high-mobility:p7-webhook-ci-gate:unit
npm run test:high-mobility:p7-webhook-delivery:postgres
npm run test:high-mobility:p7-credentialed-harness:contract
npm run test:high-mobility:p7-billing-fixture:contract
npm run test:billing:sandbox-matrix
