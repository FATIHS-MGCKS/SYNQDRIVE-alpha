#!/usr/bin/env bash
# Greenfield backup → restore rehearsal for billing cutover pre-deploy dumps (disposable PostgreSQL).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

log() { printf '[billing-cutover-backup-rehearsal] %s\n' "$*"; }
fail() { printf '[billing-cutover-backup-rehearsal] FAIL: %s\n' "$*" >&2; exit 1; }

if [[ -n "${DATABASE_URL:-}" ]] && [[ "${DATABASE_URL}" == *"app.synqdrive"* || "${DATABASE_URL}" == *"srv1374778"* ]]; then
  fail 'production-like DATABASE_URL is not permitted'
fi

PG_HOST="${CI_PG_HOST:-127.0.0.1}"
[[ "$PG_HOST" =~ ^(127\.0\.0\.1|localhost)$ ]] || fail "CI_PG_HOST must be loopback"
PG_PORT="${CI_PG_PORT:-5432}"
PG_USER="${CI_PG_USER:-synqdrive}"
PG_PASSWORD="${CI_PG_PASSWORD:-synqdrive}"
PG_SUPERUSER="${CI_PG_SUPERUSER:-$PG_USER}"
export PGPASSWORD="$PG_PASSWORD" PGHOST="$PG_HOST" PGPORT="$PG_PORT"

STAMP="$(date +%s)_$$"
SRC_DB="${BILLING_CUTOVER_REHEARSAL_SOURCE_DB:-billing_cutover_src_${STAMP}}"
DST_DB="billing_cutover_dst_${STAMP}"
CREATED_SRC=0
BACKUP_FILE="$(mktemp --suffix=.sql.gz)"
trap 'rm -f "$BACKUP_FILE"; if [[ "$CREATED_SRC" == 1 ]]; then psql -U "$PG_SUPERUSER" -d postgres -c "DROP DATABASE IF EXISTS \"${SRC_DB}\";" 2>/dev/null || true; fi; psql -U "$PG_SUPERUSER" -d postgres -c "DROP DATABASE IF EXISTS \"${DST_DB}\";" 2>/dev/null || true' EXIT

<<<<<<< HEAD
psql -v ON_ERROR_STOP=1 -U "$PG_SUPERUSER" -d postgres -c "CREATE DATABASE \"${SRC_DB}\" OWNER \"${PG_USER}\";"

export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:${PG_PORT}/${SRC_DB}?schema=public"
export SYNQDRIVE_DATABASE_IDENTITY_PROFILE=ephemeral
log "migrate deploy (partial rehearsal — latest migrations on disposable DB)"
PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 bash scripts/test/prisma-migrate-deploy-resilient.sh
=======
if [[ -z "${BILLING_CUTOVER_REHEARSAL_SOURCE_DB:-}" ]]; then
  psql -v ON_ERROR_STOP=1 -U "$PG_SUPERUSER" -d postgres -c "CREATE DATABASE \"${SRC_DB}\" OWNER \"${PG_USER}\";"
  CREATED_SRC=1
  export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:${PG_PORT}/${SRC_DB}?schema=public"
  log "migrate deploy (greenfield — resilient CI path)"
  PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 bash scripts/test/prisma-migrate-deploy-resilient.sh
else
  log "using migrated source database ${SRC_DB} (nested in pricebook gate)"
fi
>>>>>>> 19892e8ef (fix(ci): backup rehearsal reuses migrated pricebook PG)

log "pg_dump rehearsal"
pg_dump -U "$PG_USER" "$SRC_DB" | gzip >"$BACKUP_FILE"
[[ -s "$BACKUP_FILE" ]] || fail "backup empty"
gzip -t "$BACKUP_FILE" || fail "gzip integrity"

psql -v ON_ERROR_STOP=1 -U "$PG_SUPERUSER" -d postgres -c "CREATE DATABASE \"${DST_DB}\" OWNER \"${PG_USER}\";"

log "restore into fresh database"
gunzip -c "$BACKUP_FILE" | psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$DST_DB" >/dev/null

COUNT_SRC="$(psql -U "$PG_USER" -d "$SRC_DB" -tAc "SELECT COUNT(*) FROM _prisma_migrations")"
COUNT_DST="$(psql -U "$PG_USER" -d "$DST_DB" -tAc "SELECT COUNT(*) FROM _prisma_migrations")"
[[ "$COUNT_SRC" == "$COUNT_DST" ]] || fail "migration row count mismatch src=${COUNT_SRC} dst=${COUNT_DST}"

log "BACKUP_RESTORE_REHEARSAL=PASS migrations=${COUNT_SRC}"