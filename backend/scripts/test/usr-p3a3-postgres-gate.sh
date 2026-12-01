#!/usr/bin/env bash
# USR-P3A.3 disposable PostgreSQL acceptance gate (local / trusted CI runner).
set -euo pipefail
set -o pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
WORKSPACE_ROOT="${GITHUB_WORKSPACE:-$(cd "$ROOT/.." && pwd)}"
CI_ATTEST_LOG_REPO="${USR_P3A3_GATE_OUTPUT_LOG:-$WORKSPACE_ROOT/usr-p3a3-gate-output.log}"
CI_ATTEST_LOG_BACKEND="$WORKSPACE_ROOT/backend/usr-p3a3-gate-output.log"
mkdir -p "$(dirname "$CI_ATTEST_LOG_REPO")" "$(dirname "$CI_ATTEST_LOG_BACKEND")"
: > "$CI_ATTEST_LOG_BACKEND"

append_ci_attest() {
  # Single writer during gate: outer CI tee owns repo-root path until final copy.
  if [[ -n "${CI_ATTEST_LOG_BACKEND}" ]]; then
    printf '%s\n' "$1" >> "$CI_ATTEST_LOG_BACKEND"
  fi
}

finalize_ci_attest_log() {
  local f="$1"
  if [[ ! -f "$f" ]]; then
    return
  fi
  LANG=C tr -d '\000\r' < "$f" > "${f}.san"
  mv "${f}.san" "$f"
}
log_to_file() {
  if [[ -n "${GATE_LOG:-}" ]]; then
    printf '[usr-p3a3-postgres-gate] %s\n' "$*" >> "$GATE_LOG"
  fi
}
log() {
  printf '[usr-p3a3-postgres-gate] %s\n' "$*"
  log_to_file "$*"
  append_ci_attest "[usr-p3a3-postgres-gate] $*"
}
fail() {
  printf '[usr-p3a3-postgres-gate] FAIL: %s\n' "$*" >&2
  log_to_file "FAIL: $*"
  append_ci_attest "[usr-p3a3-postgres-gate] FAIL: $*"
  exit 1
}

if [[ "${DATABASE_URL:-}" == *"app.synqdrive"* || "${DATABASE_URL:-}" == *"production"* ]]; then
  fail 'production-like DATABASE_URL is not permitted'
fi

PG_HOST="${CI_PG_HOST:-127.0.0.1}"
PG_PORT="${CI_PG_PORT:-5432}"
PG_USER="${USR_P3A3_PG_USER:-${USR_P2_PG_USER:-synqdrive}}"
PG_PASSWORD="${USR_P3A3_PG_PASSWORD:-${USR_P2_PG_PASSWORD:-synqdrive}}"

if ! [[ "$PG_HOST" =~ ^(127\.0\.0\.1|localhost)$ ]]; then
  fail "PG host must be loopback (got ${PG_HOST})"
fi

EPHEMERAL_DB="${USR_P3A3_PG_DB:-usr_p2_p3a3_$(date +%s)_$$_$(openssl rand -hex 4 2>/dev/null || echo rnd)}"
if ! [[ "$EPHEMERAL_DB" =~ ^usr_p2_[a-z0-9_]+$ ]]; then
  fail 'database name must match ^usr_p2_[a-z0-9_]+$ (USR-P2 preflight compatible)'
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

MANIFEST_DIR="${USR_P3A3_GATE_EVIDENCE_DIR:-$(mktemp -d)}"
GATE_RUN_ID="${USR_P3A3_GATE_RUN_ID:-$(openssl rand -hex 12 2>/dev/null || echo "run-$$")}"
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

log 'IAM schema preflight (when script present)'
if [[ -f "${ROOT}/scripts/test/usr-p2-iam-schema-preflight.mjs" ]]; then
  node scripts/test/usr-p2-iam-schema-preflight.mjs || fail 'IAM schema preflight failed'
fi

run_jest_suite() {
  local suite_id="$1"
  local spec_file="$2"
  local json_out="$MANIFEST_DIR/${suite_id}.json"
  local exit_out="$MANIFEST_DIR/${suite_id}.exit"
  log "jest suite ${spec_file}"
  set +e
  if [[ "${suite_id}" == "p3a3_full_appmodule_boot" ]]; then
    node --max-old-space-size=8192 ./node_modules/jest/bin/jest.js "$spec_file" \
      --json --outputFile="$json_out" --runInBand --forceExit 2>&1 \
      | tee -a "$CI_ATTEST_LOG_BACKEND"
  else
    npx jest "$spec_file" --json --outputFile="$json_out" --runInBand --forceExit 2>&1 \
      | tee -a "$CI_ATTEST_LOG_BACKEND"
  fi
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

log 'USR-P3A.1 master identity PostgreSQL (full disposable suite)'
export USR_P3A1_MASTER_IDENTITY_PG=1
run_jest_suite p3a1_master_identity usr-p3a1-master-identity.postgres.integration.spec.ts

log 'USR-P3A.3 master identity security PostgreSQL'
export USR_P3A3_MASTER_IDENTITY_PG=1
run_jest_suite p3a3_master_identity_security usr-p3a3-master-identity-security.postgres.integration.spec.ts

log 'USR-P3A.3A transaction + invitation PostgreSQL'
run_jest_suite p3a3_transaction_invitation usr-p3a3-transaction-invitation.postgres.integration.spec.ts

log 'USR-P3A.3A actual first-login (public HTTP, PostgreSQL)'
export USR_P3A3_FIRST_LOGIN_HTTP_PG=1
export USR_P3A3_FIRST_LOGIN_SECURITY_EDGE_PG=1
run_jest_suite p3a3_first_login_http usr-p3a3-first-login-http.postgres.integration.spec.ts
log 'USR-P3A.3A first-login security edge (PostgreSQL)'
run_jest_suite p3a3_first_login_security_edge usr-p3a3-first-login-security-edge.postgres.integration.spec.ts

log 'USR-P3A.3A credential authority + FLE (PostgreSQL)'
export USR_P3A3_CREDENTIAL_AUTHORITY_PG=1
run_jest_suite p3a3_credential_authority usr-p3a3-credential-authority.postgres.integration.spec.ts

log 'USR-P3A.3A credential delivery edge CR01–CR03 (PostgreSQL)'
export USR_P3A3_CREDENTIAL_DELIVERY_EDGE_PG=1
run_jest_suite p3a3_credential_delivery_edge usr-p3a3-credential-delivery-edge.postgres.integration.spec.ts

log 'USR-P3A.3 identity HTTP authorization (PostgreSQL)'
export USR_P3A3_IDENTITY_HTTP_PG=1
run_jest_suite p3a3_identity_http_security usr-p3a3-identity-http-security.postgres.integration.spec.ts

log 'USR-P3A.3C full AppModule boot (PostgreSQL + SYNQDRIVE_BOOT_CHECK)'
export USR_P3A3_FULL_APPMODULE_BOOT_PG=1
run_jest_suite p3a3_full_appmodule_boot usr-p3a3-full-appmodule-boot.postgres.integration.spec.ts

log 'USR-P3A policy unit (fingerprint / replay binding)'
run_jest_suite master_global_identity_policy master-global-identity-operation.policy.spec.ts

log 'IAM invite acceptance security regression'
run_jest_suite iam_invite_acceptance_security iam-invite-acceptance.security.spec.ts

log 'USR-P3B.1 central membership PostgreSQL (mandatory child gate)'
P3B1_CHILD_DIR=$(mktemp -d)
P3B1_CHILD_LOG="$MANIFEST_DIR/p3b1-child-gate.log"
: > "$P3B1_CHILD_LOG"
set +e
(
  export USR_P3B1_GATE_EVIDENCE_DIR="$P3B1_CHILD_DIR"
  export USR_P3B1_GATE_RUN_ID="${GATE_RUN_ID}-p3b1"
  unset USR_P3B1_PG_DB || true
  bash scripts/test/usr-p3b1-postgres-gate.sh
) 2>&1 | tee -a "$P3B1_CHILD_LOG" | tee -a "$CI_ATTEST_LOG_BACKEND"
P3B1_CHILD_EC=${PIPESTATUS[0]}
set -e
if [[ "$P3B1_CHILD_EC" -ne 0 ]]; then
  fail "P3B.1 child gate exit ${P3B1_CHILD_EC}"
fi
if ! grep -q 'USR_P3B1_PG_EXECUTED=1' "$P3B1_CHILD_LOG"; then
  fail 'missing USR_P3B1_PG_EXECUTED marker from child gate'
fi
P3B1_EVIDENCE_OUT="$(node scripts/test/usr-p3b1-postgres-gate-evidence.mjs --manifest-dir "$P3B1_CHILD_DIR")" || fail 'P3B.1 structured evidence validation failed'
while IFS= read -r line; do
  log "$line"
  append_ci_attest "$line"
done <<< "$P3B1_EVIDENCE_OUT"
P3B1_MANIFEST_VERIFIED="$(echo "$P3B1_EVIDENCE_OUT" | sed -n 's/^MANIFEST_VERIFIED=//p' | tail -1)"
append_ci_attest "USR_P3B1_PG_EXECUTED=1"

log 'USR-P3B.2 central roles PostgreSQL (mandatory child gate)'
export USR_P3B2_CENTRAL_ROLES_PG=1
P3B2_CHILD_DIR=$(mktemp -d)
P3B2_CHILD_LOG="$MANIFEST_DIR/p3b2-child-gate.log"
: > "$P3B2_CHILD_LOG"
set +e
(
  export USR_P3B2_GATE_EVIDENCE_DIR="$P3B2_CHILD_DIR"
  export USR_P3B2_GATE_RUN_ID="${GATE_RUN_ID}-p3b2"
  export DATABASE_URL
  unset USR_P3B2_PG_DB || true
  bash scripts/test/usr-p3b2-postgres-gate.sh
) 2>&1 | tee -a "$P3B2_CHILD_LOG" | tee -a "$CI_ATTEST_LOG_BACKEND"
P3B2_CHILD_EC=${PIPESTATUS[0]}
set -e
if [[ "$P3B2_CHILD_EC" -ne 0 ]]; then
  fail "P3B.2 child gate exit ${P3B2_CHILD_EC}"
fi
if ! grep -q 'USR_P3B2_PG_EXECUTED=1' "$P3B2_CHILD_LOG"; then
  fail 'missing USR_P3B2_PG_EXECUTED marker from child gate'
fi
P3B2_EVIDENCE_OUT="$(node scripts/test/usr-p3b2-postgres-gate-evidence.mjs --manifest-dir "$P3B2_CHILD_DIR")" || fail 'P3B.2 structured evidence validation failed'
while IFS= read -r line; do
  log "$line"
  append_ci_attest "$line"
done <<< "$P3B2_EVIDENCE_OUT"
P3B2_MANIFEST_VERIFIED="$(echo "$P3B2_EVIDENCE_OUT" | sed -n 's/^MANIFEST_VERIFIED=//p' | tail -1)"
append_ci_attest "USR_P3B2_PG_EXECUTED=1"

log 'USR-P3B.3 global account lifecycle PostgreSQL (mandatory child gate)'
export USR_P3B3_GLOBAL_ACCOUNT_PG=1
P3B3_CHILD_DIR=$(mktemp -d)
P3B3_CHILD_LOG="$MANIFEST_DIR/p3b3-child-gate.log"
: > "$P3B3_CHILD_LOG"
set +e
(
  export USR_P3B3_GATE_EVIDENCE_DIR="$P3B3_CHILD_DIR"
  export USR_P3B3_GATE_RUN_ID="${GATE_RUN_ID}-p3b3"
  export DATABASE_URL
  unset USR_P3B3_PG_DB || true
  bash scripts/test/usr-p3b3-postgres-gate.sh
) 2>&1 | tee -a "$P3B3_CHILD_LOG" | tee -a "$CI_ATTEST_LOG_BACKEND"
P3B3_CHILD_EC=${PIPESTATUS[0]}
set -e
if [[ "$P3B3_CHILD_EC" -ne 0 ]]; then
  fail "P3B.3 child gate exit ${P3B3_CHILD_EC}"
fi
if ! grep -q 'USR_P3B3_PG_EXECUTED=1' "$P3B3_CHILD_LOG"; then
  fail 'missing USR_P3B3_PG_EXECUTED marker from child gate'
fi
P3B3_EVIDENCE_OUT="$(node scripts/test/usr-p3b3-postgres-gate-evidence.mjs --manifest-dir "$P3B3_CHILD_DIR")" || fail 'P3B.3 structured evidence validation failed'
while IFS= read -r line; do
  log "$line"
  append_ci_attest "$line"
done <<< "$P3B3_EVIDENCE_OUT"
P3B3_MANIFEST_VERIFIED="$(echo "$P3B3_EVIDENCE_OUT" | sed -n 's/^MANIFEST_VERIFIED=//p' | tail -1)"
append_ci_attest "USR_P3B3_PG_EXECUTED=1"

log 'validate structured gate evidence (P3A segment)'
EVIDENCE_OUT="$(node scripts/test/usr-p3a3-postgres-gate-evidence.mjs --manifest-dir "$MANIFEST_DIR")" || fail 'gate evidence validation failed'
TOTAL_PASSED_TESTS=0
while IFS= read -r line; do
  echo "$line"
  log_to_file "$line"
  append_ci_attest "$line"
  if [[ "$line" =~ ^TOTAL_PASSED_TESTS=([0-9]+)$ ]]; then
    TOTAL_PASSED_TESTS="${BASH_REMATCH[1]}"
  fi
done <<< "$EVIDENCE_OUT"

log 'validate combined P3A + P3B.1 + P3B.2 + P3B.3 gate attestation'
COMBINED_OUT="$(node scripts/test/usr-p3a3-p3b1-combined-gate-evidence.mjs \
  --tested-sha "$TESTED_CODE_SHA" \
  --p3a-evidence "$EVIDENCE_OUT" \
  --p3b1-evidence "$P3B1_EVIDENCE_OUT" \
  --p3b1-marker 1 \
  --p3b1-manifest "${P3B1_MANIFEST_VERIFIED:-NO}" \
  --p3b2-evidence "$P3B2_EVIDENCE_OUT" \
  --p3b2-marker 1 \
  --p3b2-manifest "${P3B2_MANIFEST_VERIFIED:-NO}" \
  --p3b3-evidence "$P3B3_EVIDENCE_OUT" \
  --p3b3-marker 1 \
  --p3b3-manifest "${P3B3_MANIFEST_VERIFIED:-NO}" \
  --mandatory-four-segment 1)" || fail 'combined gate evidence validation failed'
while IFS= read -r line; do
  echo "$line"
  log_to_file "$line"
  append_ci_attest "$line"
done <<< "$COMBINED_OUT"

log 'combined orchestration negative harness'
bash scripts/test/usr-p3a3-p3b1-combined-orchestration-negative-harness.sh | tee -a "$CI_ATTEST_LOG_BACKEND" || fail 'combined orchestration negative harness failed'

log "PASS disposable database ${EPHEMERAL_DB}"
append_ci_attest "Tests: ${TOTAL_PASSED_TESTS} passed"
append_ci_attest "Tests: 0 failed"
append_ci_attest "Tests: 0 skipped"
append_ci_attest "USR_P3A3_PG_EXECUTED=1"
append_ci_attest "USR_P3A3_PG_DB=${EPHEMERAL_DB}"
append_ci_attest "USR_P3A3_PG_HOST=${PG_HOST}"
echo "USR_P3A3_PG_EXECUTED=1"
echo "USR_P3A3_PG_DB=${EPHEMERAL_DB}"
echo "USR_P3A3_PG_HOST=${PG_HOST}"

finalize_ci_attest_log "$CI_ATTEST_LOG_BACKEND"
cp "$CI_ATTEST_LOG_BACKEND" "$CI_ATTEST_LOG_REPO"
finalize_ci_attest_log "$CI_ATTEST_LOG_REPO"
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
  if [[ ! -s "$CI_ATTEST_LOG_REPO" ]]; then
    fail 'CI attest log empty at workspace root'
  fi
  if [[ ! -s "$CI_ATTEST_LOG_BACKEND" ]]; then
    fail 'CI attest log empty under backend/'
  fi
  log "CI attest log ready bytes=$(wc -c < "$CI_ATTEST_LOG_REPO") path=${CI_ATTEST_LOG_REPO}"
fi