#!/usr/bin/env bash
# USR-P3B.1 disposable PostgreSQL acceptance gate (loopback usr_p2_* only).
set -euo pipefail
set -o pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

fail() {
  printf '[usr-p3b1-postgres-gate] FAIL: %s\n' "$*" >&2
  exit 1
}

log() {
  printf '[usr-p3b1-postgres-gate] %s\n' "$*"
  if [[ -n "${GATE_LOG:-}" ]]; then
    printf '[usr-p3b1-postgres-gate] %s\n' "$*" >> "$GATE_LOG"
  fi
}

if [[ "${DATABASE_URL:-}" == *"app.synqdrive"* || "${DATABASE_URL:-}" == *"production"* ]]; then
  fail 'production-like DATABASE_URL is not permitted'
fi

PG_HOST="${CI_PG_HOST:-127.0.0.1}"
PG_PORT="${CI_PG_PORT:-5432}"
PG_USER="${USR_P3B1_PG_USER:-${USR_P2_PG_USER:-synqdrive}}"
PG_PASSWORD="${USR_P3B1_PG_PASSWORD:-${USR_P2_PG_PASSWORD:-synqdrive}}"

if ! [[ "$PG_HOST" =~ ^(127\.0\.0\.1|localhost)$ ]]; then
  fail "PG host must be loopback (got ${PG_HOST})"
fi

EPHEMERAL_DB="${USR_P3B1_PG_DB:-usr_p2_p3b1_$(date +%s)_$$_$(openssl rand -hex 4 2>/dev/null || echo rnd)}"
if ! [[ "$EPHEMERAL_DB" =~ ^usr_p2_[a-z0-9_]+$ ]]; then
  fail 'database name must match ^usr_p2_[a-z0-9_]+$'
fi
if [[ "$EPHEMERAL_DB" != usr_p2_* ]]; then
  fail 'USR_P3B1_PG_DB override rejected: must use usr_p2_ prefix'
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

MANIFEST_DIR="${USR_P3B1_GATE_EVIDENCE_DIR:-$(mktemp -d)}"
GATE_RUN_ID="${USR_P3B1_GATE_RUN_ID:-$(openssl rand -hex 12 2>/dev/null || echo "run-$$")}"
TESTED_CODE_SHA="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)"
GATE_LOG="$MANIFEST_DIR/gate.log"
: > "$GATE_LOG"

printf '{"runId":"%s","testedCodeSha":"%s","startedAt":"%s"}\n' \
  "$GATE_RUN_ID" "$TESTED_CODE_SHA" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$MANIFEST_DIR/run-meta.json"

log "create disposable database ${EPHEMERAL_DB}"
psql_admin -c "CREATE DATABASE \"${EPHEMERAL_DB}\";" >/dev/null
CREATED_BY_GATE=1

export DATABASE_URL="postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:${PG_PORT}/${EPHEMERAL_DB}?schema=public"

log 'migrate deploy (resilient)'
PRISMA_MIGRATE_EPHEMERAL_RECOVERY=1 bash scripts/test/prisma-migrate-deploy-resilient.sh

IAM_PARITY_SQL="${ROOT}/scripts/test/sql/ensure-ephemeral-iam-schema-parity.sql"
if [[ -f "${IAM_PARITY_SQL}" ]]; then
  log 'apply disposable IAM schema parity'
  psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$EPHEMERAL_DB" < "${IAM_PARITY_SQL}" >/dev/null
fi

if [[ -f "${ROOT}/scripts/test/usr-p2-iam-schema-preflight.mjs" ]]; then
  log 'IAM schema preflight'
  node scripts/test/usr-p2-iam-schema-preflight.mjs || fail 'IAM schema preflight failed'
fi

run_jest_suite() {
  local suite_id="$1"
  local spec_file="$2"
  local json_out="$MANIFEST_DIR/${suite_id}.json"
  local exit_out="$MANIFEST_DIR/${suite_id}.exit"
  log "jest suite ${spec_file}"
  set +e
  npx jest "$spec_file" --json --outputFile="$json_out" --runInBand --forceExit 2>&1 | tee -a "$GATE_LOG"
  local ec=${PIPESTATUS[0]}
  set -e
  echo "$ec" > "$exit_out"
  if [ "$ec" -ne 0 ]; then
    fail "jest failed suite=${suite_id} spec=${spec_file} exit=${ec}"
  fi
  node -e "
    const fs=require('fs');
    const p=process.argv[1];
    const runId=process.argv[2];
    const j=JSON.parse(fs.readFileSync(p,'utf8'));
    j.runId=runId;
    fs.writeFileSync(p, JSON.stringify(j));
  " "$json_out" "$GATE_RUN_ID"
}

export USR_P3B1_CENTRAL_MEMBERSHIP_PG=1
export USR_P3A3_IDENTITY_HTTP_PG=1

MANIFEST_JSON="${ROOT}/scripts/test/usr-p3b1-gate-suite-manifest.json"
while IFS='|' read -r suite_id spec_suffix log_marker; do
  [ -z "$suite_id" ] && continue
  log "$log_marker"
  run_jest_suite "$suite_id" "$spec_suffix"
done < <(node -e "
const m=require(process.argv[1]);
for (const s of m.suites) console.log([s.id, s.specSuffix, s.logMarker].join('|'));
" "$MANIFEST_JSON")

log 'USR-P3B.1 gate evidence negative harness'
bash scripts/test/usr-p3b1-postgres-gate-evidence-negative-harness.sh | tee -a "$GATE_LOG" || fail 'negative harness failed'

EVIDENCE_OUT="$(node scripts/test/usr-p3b1-postgres-gate-evidence.mjs --manifest-dir "$MANIFEST_DIR")" || fail 'gate evidence validation failed'
while IFS= read -r line; do
  log "$line"
done <<< "$EVIDENCE_OUT"
log "USR_P3B1_PG_EXECUTED=1"
log "USR_P3B1_PG_DB=${EPHEMERAL_DB}"
log "USR_P3B1_PG_HOST=${PG_HOST}"
echo "$EVIDENCE_OUT"
echo "USR_P3B1_PG_EXECUTED=1"
echo "USR_P3B1_PG_DB=${EPHEMERAL_DB}"
echo "USR_P3B1_PG_HOST=${PG_HOST}"