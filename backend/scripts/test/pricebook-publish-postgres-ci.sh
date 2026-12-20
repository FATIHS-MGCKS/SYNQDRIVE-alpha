#!/usr/bin/env bash
# Disposable PostgreSQL gate for pricebook publish regression.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

log() { printf '[pricebook-publish-postgres-gate] %s\n' "$*"; }
fail() { printf '[pricebook-publish-postgres-gate] FAIL: %s\n' "$*" >&2; exit 1; }

if [[ -n "${DATABASE_URL:-}" ]]; then
  if [[ "${DATABASE_URL}" == *"app.synqdrive"* || "${DATABASE_URL}" == *"srv1374778"* ]]; then
    fail 'production-like DATABASE_URL is not permitted'
  fi
fi

PG_HOST="${CI_PG_HOST:-127.0.0.1}"
if ! [[ "$PG_HOST" =~ ^(127\.0\.0\.1|localhost)$ ]]; then
  fail "CI_PG_HOST must be loopback (got ${PG_HOST})"
fi
PG_PORT="${CI_PG_PORT:-5432}"
PG_USER="${CI_PG_USER:-synqdrive}"
PG_PASSWORD="${CI_PG_PASSWORD:-synqdrive}"

EPHEMERAL_DB="${PRICEBOOK_PUBLISH_PG_DB:-pricebook_publish_disposable_$(date +%s)_$$}"
if ! [[ "$EPHEMERAL_DB" =~ ^pricebook_publish_disposable_[a-z0-9_]+$ ]]; then
  fail 'database name must match ^pricebook_publish_disposable_[a-z0-9_]+$'
fi
CREATED_BY_GATE=0

export PGPASSWORD="$PG_PASSWORD"
export PGHOST="$PG_HOST"
export PGPORT="$PG_PORT"

psql_admin() {
  psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d postgres "$@"
}

cleanup() {
  if [[ "${CREATED_BY_GATE:-0}" == 1 && -n "${EPHEMERAL_DB:-}" ]]; then
    psql_admin -c "DROP DATABASE IF EXISTS \"${EPHEMERAL_DB}\";" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

log "create disposable database ${EPHEMERAL_DB}"
psql_admin -c "CREATE DATABASE \"${EPHEMERAL_DB}\";" >/dev/null
CREATED_BY_GATE=1

export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:${PG_PORT}/${EPHEMERAL_DB}?schema=public"
PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 bash scripts/test/prisma-migrate-deploy-resilient.sh

log 'run versioned P1R schema/protocol validation queries'
psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$EPHEMERAL_DB" \
  -f ../architecture/billing-saas/evidence/P2_P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql

export PRICEBOOK_PUBLISH_POSTGRES_INTEGRATION=1
npm run test:billing:pricebook-publish:postgres
npm run test:billing:pricebook:p7:certification

log 'billing dashboard KPI contract integrity (BILLING-KPI-PR1+)'
export BILLING_KPI_CONTRACT_SHA256='74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7'
export BILLING_KPI_PRODUCER_BINDING_REQUIRED=1
bash scripts/ci/verify-billing-dashboard-kpi-gate.sh

log 'run BILLING-KPI producer binding unit specs'
npm run test:billing:dashboard-kpi-producer

log 'run BILLING-KPI-PR6 producer terminal certification specs'
npm run test:billing:dashboard-kpi-producer-cert

log 'run BILLING-KPI-PR5 HTTP IAM security specs'
npm run test:billing:dashboard-kpi-http-security

log 'run BILLING-KPI-PR2 financial postgres integration'
npm run test:billing:dashboard-kpi-financial:postgres

log 'BILLING-KPI-PR6 producer_required gate (guarded admitted flag)'
export BILLING_DASHBOARD_KPI_GATE_MODE='producer_required'
export BILLING_KPI_PRODUCER_ADMITTED='1'
bash scripts/ci/verify-billing-dashboard-kpi-gate.sh

log 'billing pricebook cutover executor contract (T1 fail-closed prep)'
bash scripts/ops/billing-pricebook-cutover-executor.contract.selftest.sh
npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts --runInBand

log 'billing cutover backup restore rehearsal (disposable PG)'
export BILLING_CUTOVER_REHEARSAL_SOURCE_DB="${EPHEMERAL_DB}"
bash scripts/test/billing-pricebook-cutover-backup-restore-rehearsal.sh

log 'PASS'