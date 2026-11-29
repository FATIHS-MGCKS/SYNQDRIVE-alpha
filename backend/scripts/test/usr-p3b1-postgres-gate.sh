#!/usr/bin/env bash
# USR-P3B.1 disposable PostgreSQL gate (opt-in suites on loopback usr_p2_* DB).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

PG_HOST="${CI_PG_HOST:-127.0.0.1}"
PG_USER="${USR_P3B1_PG_USER:-${USR_P2_PG_USER:-synqdrive}}"
PG_PASSWORD="${USR_P3B1_PG_PASSWORD:-${USR_P2_PG_PASSWORD:-synqdrive}}"
EPHEMERAL_DB="${USR_P3B1_PG_DB:-usr_p2_p3b1_$(date +%s)_$$}"
export PGPASSWORD="$PG_PASSWORD"

psql -v ON_ERROR_STOP=1 -U "$PG_USER" -h "$PG_HOST" -d postgres -c "CREATE DATABASE \"${EPHEMERAL_DB}\";"
trap 'psql -U "$PG_USER" -h "$PG_HOST" -d postgres -c "DROP DATABASE IF EXISTS \"${EPHEMERAL_DB}\";"' EXIT

export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:5432/${EPHEMERAL_DB}?schema=public"
PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 bash scripts/test/prisma-migrate-deploy-resilient.sh
psql -v ON_ERROR_STOP=1 -U "$PG_USER" -h "$PG_HOST" -d "$EPHEMERAL_DB" < scripts/test/sql/ensure-ephemeral-iam-schema-parity.sql
node scripts/test/usr-p2-iam-schema-preflight.mjs

export USR_P3B1_CENTRAL_MEMBERSHIP_PG=1
npx jest usr-p3b1-central-membership.postgres.integration.spec --runInBand
echo "USR_P3B1_PG_EXECUTED=1"