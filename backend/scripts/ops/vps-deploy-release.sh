#!/usr/bin/env bash
set -eu -o pipefail

DEPLOY_EXECUTOR_OPS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_EXECUTOR_ROOT="$(cd "${DEPLOY_EXECUTOR_OPS_DIR}/../../.." && pwd)"
# shellcheck source=lib/vps-exp021-fleet-deploy-guard.lib.sh
source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-exp021-fleet-deploy-guard.lib.sh"
# shellcheck source=lib/vps-deploy-monitoring-outcome.lib.sh
source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-deploy-monitoring-outcome.lib.sh"

GIT_REPO="${SYNQDRIVE_GIT_REPO:-https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha.git}"
REQUESTED_SHA="${SYNQDRIVE_REQUESTED_DEPLOY_SHA:-}"

vps_validate_requested_deploy_sha() {
  local sha=$1
  if [[ ! "$sha" =~ ^[0-9a-fA-F]{40}$ ]]; then
    echo "!! ABORT: invalid SYNQDRIVE_REQUESTED_DEPLOY_SHA (must be 40-char hex commit)" >&2
    exit 1
  fi
}

if [[ -z "$REQUESTED_SHA" ]]; then
  echo "!! ABORT: SYNQDRIVE_REQUESTED_DEPLOY_SHA is required (VO5C deploy target admission)" >&2
  exit 1
fi
vps_validate_requested_deploy_sha "$REQUESTED_SHA"

if [[ -f "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-vo5c-security-floor.lib.sh" ]]; then
  # shellcheck source=lib/vps-vo5c-security-floor.lib.sh
  source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-vo5c-security-floor.lib.sh"
  # shellcheck source=lib/vps-vo5c-deploy-admission.lib.sh
  source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-vo5c-deploy-admission.lib.sh"
  EXECUTOR_HEAD="$(git -C "$DEPLOY_EXECUTOR_ROOT" rev-parse HEAD 2>/dev/null || true)"
  if [[ -n "$EXECUTOR_HEAD" ]]; then
    vps_vo5c_verify_executor_tree_integrity "$DEPLOY_EXECUTOR_ROOT" "$EXECUTOR_HEAD" || {
      echo "!! ABORT: deploy executor tree integrity check failed (VO5C)" >&2
      exit 1
    }
  fi
  # shellcheck source=lib/vps-vo5c-production-deploy-bypass-enforcement.lib.sh
  source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-vo5c-production-deploy-bypass-enforcement.lib.sh"
  vps_vo5c_assert_production_deploy_canonical_authority "$DEPLOY_EXECUTOR_ROOT" "$REQUESTED_SHA" || {
    echo "!! ABORT: production deploy bypass enforcement (VO5C P4B15)" >&2
    exit 1
  }
fi

vps_clone_release_at_sha() {
  local dest=$1
  local sha=$2
  vps_validate_requested_deploy_sha "$sha"
  if [[ -z "$sha" ]]; then
    echo "!! ABORT: SYNQDRIVE_REQUESTED_DEPLOY_SHA is required (DEC-016 exact-SHA deploy provenance)" >&2
    exit 1
  fi
  rm -rf "$dest"
  mkdir -p "$dest"
  git -C "$dest" init -q
  git -C "$dest" remote add origin "$GIT_REPO"
  git -C "$dest" fetch --depth 1 origin "$sha"
  git -C "$dest" checkout -q FETCH_HEAD
  local actual
  actual="$(git -C "$dest" rev-parse HEAD)"
  if [[ "$actual" != "$sha" ]]; then
    echo "!! ABORT: release source SHA ${actual} != requested ${sha}" >&2
    exit 1
  fi
  echo "==> Release source SHA verified: ${sha:0:12}"
}

RELEASE_ID="$(date -u +%Y%m%d%H%M%S)_v4994"
RELEASE_DIR="/opt/synqdrive/releases/${RELEASE_ID}"
BACKUP_DIR="/opt/synqdrive/shared/backups"
TS="$(date -u +%Y%m%d%H%M%S)"

vps_run_production_db_preflight() {
  local backup_file="${1:-}"
  local ops_dir="${2:-$DEPLOY_EXECUTOR_OPS_DIR}"
  if [[ -f "${ops_dir}/vps-production-database-deploy-preflight.sh" ]]; then
    export SYNQDRIVE_DATABASE_IDENTITY_PROFILE=production_vps
    if [[ -n "$backup_file" ]]; then
      bash "${ops_dir}/vps-production-database-deploy-preflight.sh" "$backup_file"
    else
      bash "${ops_dir}/vps-production-database-deploy-preflight.sh"
    fi
    return 0
  fi
  if [[ ! -f /opt/synqdrive/shared/backend.env ]]; then
    return 0
  fi
  echo "!! ABORT: production VPS deploy requires database guard preflight (executor missing ${ops_dir}/vps-production-database-deploy-preflight.sh)" >&2
  exit 41
}

echo "==> Pre-deploy production database identity preflight (live schema)"
vps_run_production_db_preflight "" "$DEPLOY_EXECUTOR_OPS_DIR"

echo "==> Pre-deploy DB backup"
mkdir -p "$BACKUP_DIR"

DISK_USE_PCT="$(df / | tail -1 | awk '{print $5}' | tr -d '%')"
if [[ "$DISK_USE_PCT" -ge 90 ]]; then
  echo "!! ABORT: root filesystem ${DISK_USE_PCT}% full — free disk before deploy" >&2
  exit 1
fi
if [[ "$DISK_USE_PCT" -ge 85 ]]; then
  echo "!! WARN: root filesystem ${DISK_USE_PCT}% full"
fi

PRE_DEPLOY_BACKUP="${BACKUP_DIR}/db-pre-deploy-${TS}.sql.gz"
sudo -u postgres pg_dump synqdrive | gzip > "${PRE_DEPLOY_BACKUP}"
if [[ ! -s "${PRE_DEPLOY_BACKUP}" ]]; then
  echo "!! ABORT: pre-deploy backup missing or empty (${PRE_DEPLOY_BACKUP})" >&2
  exit 1
fi
if ! gzip -t "${PRE_DEPLOY_BACKUP}"; then
  echo "!! ABORT: pre-deploy backup failed gzip integrity check (${PRE_DEPLOY_BACKUP})" >&2
  exit 1
fi
echo "Pre-deploy backup OK: ${PRE_DEPLOY_BACKUP} ($(stat -c%s "${PRE_DEPLOY_BACKUP}") bytes)"
# shellcheck source=lib/production-database-identity-guard.lib.sh
source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/production-database-identity-guard.lib.sh"
pdb_guard_write_backup_capture_sidecar "${PRE_DEPLOY_BACKUP}" synqdrive >/dev/null
if [[ -x /opt/synqdrive/current/backend/scripts/ops/vps-backup-status-textfile.sh ]]; then
  bash /opt/synqdrive/current/backend/scripts/ops/vps-backup-status-textfile.sh "$(date +%s)" || true
fi

echo "==> Pre-deploy backup content gate"
vps_run_production_db_preflight "${PRE_DEPLOY_BACKUP}" "$DEPLOY_EXECUTOR_OPS_DIR"

echo "==> Clone release ${RELEASE_ID}"
vps_clone_release_at_sha "$RELEASE_DIR" "$REQUESTED_SHA"

RELEASE_OPS_DIR="${RELEASE_DIR}/backend/scripts/ops"
# VO5C: target admission before migrations, promotion, or process restarts.
# shellcheck source=lib/vps-vo5c-security-floor.lib.sh
source "${RELEASE_OPS_DIR}/lib/vps-vo5c-security-floor.lib.sh"
# shellcheck source=lib/vps-vo5c-deploy-admission.lib.sh
source "${RELEASE_OPS_DIR}/lib/vps-vo5c-deploy-admission.lib.sh"
if ! vps_vo5c_assert_deploy_target_admitted "$RELEASE_DIR" "$REQUESTED_SHA"; then
  echo "!! ABORT: deploy target failed VO5C security-floor admission for ${REQUESTED_SHA}" >&2
  exit 1
fi
echo "==> VO5C deploy target admitted: ${REQUESTED_SHA:0:12}"

# Billing pricebook T1 interlock (DB-truth pending P2–P5 migrations; cutover window token required otherwise).
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${RELEASE_OPS_DIR}/lib/billing-pricebook-cutover.lib.sh"
billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$RELEASE_DIR" "$REQUESTED_SHA" || exit "$?"

echo "==> Link shared env/uploads"
ln -sfn /opt/synqdrive/shared/backend.env "$RELEASE_DIR/backend/.env"
ln -sfn /opt/synqdrive/shared/frontend.env "$RELEASE_DIR/frontend/.env"
ln -sfn /opt/synqdrive/shared/uploads "$RELEASE_DIR/backend/uploads"

echo "==> Link shared document storage"
SHARED_DOCS="/opt/synqdrive/shared/storage/documents"
mkdir -p "$SHARED_DOCS" "$RELEASE_DIR/backend/storage"
if [[ -d /opt/synqdrive/current/backend/storage/documents ]] && [[ ! -L /opt/synqdrive/current/backend/storage/documents ]]; then
  rsync -a /opt/synqdrive/current/backend/storage/documents/ "$SHARED_DOCS/" || true
fi
for legacy_docs in /opt/synqdrive/releases/*/backend/storage/documents; do
  if [[ -d "$legacy_docs" ]] && [[ ! -L "$legacy_docs" ]]; then
    rsync -a "$legacy_docs/" "$SHARED_DOCS/" || true
  fi
done
ln -sfn "$SHARED_DOCS" "$RELEASE_DIR/backend/storage/documents"

echo "==> Sync ClickHouse shared config (Phase 2D.7 M4)"
SHARED_CH="/opt/synqdrive/shared/clickhouse"
mkdir -p "$SHARED_CH/backups" "$SHARED_CH/config/config.d" "$SHARED_CH/config/users.d"
chmod 700 "$SHARED_CH" "$SHARED_CH/backups" 2>/dev/null || true
if [[ -d "$RELEASE_DIR/backend/docker/clickhouse/config.d" ]]; then
  install -m 644 "$RELEASE_DIR/backend/docker/clickhouse/config.d/"*.xml "$SHARED_CH/config/config.d/"
fi
if [[ -d "$RELEASE_DIR/backend/docker/clickhouse/users.d" ]]; then
  install -m 644 "$RELEASE_DIR/backend/docker/clickhouse/users.d/"*.xml "$SHARED_CH/config/users.d/"
fi
if [[ -f "$RELEASE_DIR/backend/docker-compose.vps-clickhouse.yml" ]]; then
  if ! grep -q 'COMPOSE_FILE=.*vps-clickhouse' /opt/synqdrive/shared/backend.env 2>/dev/null; then
    echo "# ClickHouse VPS override (Phase 2D.7) — uncomment after first remediation run:"
    echo "# COMPOSE_FILE=/opt/synqdrive/current/backend/docker-compose.yml:/opt/synqdrive/current/backend/docker-compose.vps-clickhouse.yml"
  fi
fi

echo "==> Backend install/build/migrate"
cd "$RELEASE_DIR/backend"
npm ci
npx prisma generate
export SYNQDRIVE_MIGRATION_AUTHORITY=1
export SYNQDRIVE_DATABASE_IDENTITY_PROFILE=production_vps
if [[ -z "${DATABASE_URL:-}" && -f /opt/synqdrive/shared/backend.env ]]; then
  DATABASE_URL="$(grep -m1 '^DATABASE_URL=' /opt/synqdrive/shared/backend.env | cut -d= -f2- | tr -d '"')"
  export DATABASE_URL
fi
vps_run_production_db_preflight "${PRE_DEPLOY_BACKUP}" "$RELEASE_OPS_DIR"
if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING:-0}" == "1" ]]; then
  # shellcheck source=lib/billing-pricebook-cutover.lib.sh
  source "${RELEASE_OPS_DIR}/lib/billing-pricebook-cutover.lib.sh"
  billing_pricebook_cutover_assert_draining_enabled || exit 42
  billing_pricebook_cutover_assert_replicas_stopped || exit 42
  echo "==> Billing pricebook cutover: replica stop + draining gate OK before migrate"
fi
STAMP_PATH="${PDB_GUARD_AUTHORITY_STAMP_PATH:-/opt/synqdrive/shared/state/migration-authority.stamp}"
export SYNQDRIVE_MIGRATION_PREFLIGHT_NONCE="$(pdb_guard_read_migration_preflight_nonce "$STAMP_PATH")"
export SYNQDRIVE_STAMP_OID_LIVE="$(
  sudo -u postgres psql -d synqdrive -tAc "SELECT oid::text FROM pg_database WHERE datname='synqdrive'" | tr -d '[:space:]'
)"
npm run prisma:migrate:deploy
pdb_guard_consume_migration_authority_stamp "$DATABASE_URL"
sudo -u postgres psql -d synqdrive -v ON_ERROR_STOP=1 \
  -f "$RELEASE_DIR/backend/scripts/ops/pg-fix-app-table-ownership.sql"
npm run build

echo "==> EXP-021 fleet coordinator deploy capability preflight (executing deploy authority)"
vps_exp021_verify_target_fleet_capability "$RELEASE_DIR" "/opt/synqdrive/shared/backend.env"
TARGET_PREFLIGHT="${RELEASE_DIR}/backend/scripts/ops/reference-capture-exp021-fleet-deploy-preflight.sh"
if [[ -f "$TARGET_PREFLIGHT" ]]; then
  echo "==> EXP-021 fleet coordinator target preflight helper present — supplemental check"
  EXP021_FLEET_DEPLOY_PREFLIGHT_BACKEND_ENV="/opt/synqdrive/shared/backend.env" bash "$TARGET_PREFLIGHT" "$RELEASE_DIR"
fi

echo "==> Frontend install/build"
cd "$RELEASE_DIR/frontend"
npm ci
npm run build

echo "==> Boot check (resolve module graph before promoting the release)"
cd "$RELEASE_DIR/backend"
if ! SYNQDRIVE_BOOT_CHECK=1 timeout 120 node dist/src/main.js; then
  echo "!! ABORT: release ${RELEASE_ID} failed to bootstrap — current release left untouched" >&2
  exit 1
fi

if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING:-0}" == "1" ]]; then
  echo "==> Billing pricebook cutover: migrate/build/boot complete — skipping current switch and rolling"
  echo "RELEASE_DIR=${RELEASE_DIR}"
  echo "REQUESTED_SHA=${REQUESTED_SHA}"
  echo "NEXT: operator runbook — promote current and start replicas manually (no vps_replica_rolling_deploy)"
  exit 0
fi

echo "==> Switch current + rolling multi-replica restart"
# Source ops libs from the NEW release being promoted — not the pre-switch current
# symlink copy of this script (P1.8.3 / OQ-18 bootstrap caveat: old current would
# load pre-P1.8.3.1 verify_post_deploy without the convergence gate).
# Candidate release carries canonical VO5C rollback authority (required before any replica ops).
vps_vo5c_require_rollback_guard_ready || exit 1
export SYNQDRIVE_VO5C_ROLLBACK_AUTHORITY_OPS_DIR="${RELEASE_OPS_DIR}"
# shellcheck source=vps-production-replica-topology.config.sh
source "${RELEASE_OPS_DIR}/vps-production-replica-topology.config.sh"
if [[ "${SYNQDRIVE_DI_S4F7Q_EXACT_RC_ATTESTATION_GATE:-0}" == "1" ]]; then
  if [[ -z "${SYNQDRIVE_DEPLOY_CONTROLLER_ROOT:-}" ]] || [[ -z "${EXPECTED_DEPLOY_CONTROLLER_SHA:-}" ]]; then
    echo "!! ABORT: guarded exact-RC deploy requires SYNQDRIVE_DEPLOY_CONTROLLER_ROOT and EXPECTED_DEPLOY_CONTROLLER_SHA" >&2
    exit 1
  fi
  # shellcheck source=lib/vps-deploy-controller.lib.sh
  source "${SYNQDRIVE_DEPLOY_CONTROLLER_ROOT}/backend/scripts/ops/lib/vps-deploy-controller.lib.sh"
  vps_deploy_controller_verify_exact_sha || exit 1
  CONTROLLER_OPS_DIR="$(vps_deploy_controller_ops_dir)"
  echo "==> S4F-7R guarded deploy: orchestration from controller ${EXPECTED_DEPLOY_CONTROLLER_SHA:0:12}"
  vps_vo5c_load_authority_from_ops_dir "${RELEASE_OPS_DIR}" || exit 1
  export SYNQDRIVE_VO5C_ROLLBACK_AUTHORITY_OPS_DIR="${RELEASE_OPS_DIR}"
  # Rolling + rollback helpers must come from the candidate release (VO5C guard), not an older controller copy.
  # shellcheck source=lib/vps-production-replica.lib.sh
  source "${RELEASE_OPS_DIR}/lib/vps-production-replica.lib.sh"
  vps_vo5c_require_rollback_guard_ready || exit 1
  export SYNQDRIVE_DI_S4F7Q_FORWARD_EXACT_RC_GATE=1
else
  # shellcheck source=lib/vps-deploy-controller.lib.sh
  if [[ -f "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-deploy-controller.lib.sh" ]]; then
    # shellcheck source=lib/vps-deploy-controller.lib.sh
    source "${DEPLOY_EXECUTOR_OPS_DIR}/lib/vps-deploy-controller.lib.sh"
  fi
  # shellcheck source=lib/vps-production-replica.lib.sh
  source "${RELEASE_OPS_DIR}/lib/vps-production-replica.lib.sh"
fi

TARGET_SHA="$(vps_replica_release_sha "$RELEASE_DIR")"
if [[ "$TARGET_SHA" != "$REQUESTED_SHA" ]]; then
  echo "!! ABORT: TARGET_SHA ${TARGET_SHA} != REQUESTED_SHA ${REQUESTED_SHA}" >&2
  exit 1
fi
echo "==> Deploy provenance: REQUESTED_SHA=${REQUESTED_SHA:0:12} TARGET_SHA=${TARGET_SHA:0:12}"
DEPLOY_STATE_FILE="${SYNQDRIVE_DEPLOY_STATE_DIR}/last-deploy-state.env"
ROLLBACK_ON_FAIL=1

vps_replica_capture_deploy_state "$DEPLOY_STATE_FILE"

ln -sfn "$RELEASE_DIR" /opt/synqdrive/current

if ! vps_replica_rolling_deploy "$RELEASE_DIR" "$TARGET_SHA"; then
  echo "!! ABORT: multi-replica rolling deploy failed for ${RELEASE_ID}" >&2
  if [[ "$ROLLBACK_ON_FAIL" -eq 1 ]]; then
    echo "==> Rolling back to previous release"
    set +e
    vps_replica_rollback "$DEPLOY_STATE_FILE"
    _P4B16_RB_RC=$?
    set -e
    if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
      # shellcheck source=lib/vps-release-attestation-integration.lib.sh
      source "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh"
      if vps_p4b16_is_partial_success_rc "$_P4B16_RB_RC"; then
        echo "==> Rollback replicas restored; P4B16 attestation reconciliation required (exit ${_P4B16_RB_RC})" >&2
      elif ! vps_p4b16_rollback_runtime_ok "$_P4B16_RB_RC"; then
        vps_vo5c_log_unsafe_rollback_containment "deploy_rolling_fail_rollback_blocked"
      fi
    elif [[ "$_P4B16_RB_RC" -ne 0 ]]; then
      vps_vo5c_log_unsafe_rollback_containment "deploy_rolling_fail_rollback_blocked"
    fi
  fi
  exit 1
fi

if ! vps_replica_verify_post_deploy "$RELEASE_DIR" "$TARGET_SHA"; then
  echo "!! ABORT: post-deploy multi-replica verification failed for ${RELEASE_ID}" >&2
  if [[ "$ROLLBACK_ON_FAIL" -eq 1 ]]; then
    echo "==> Rolling back to previous release"
    set +e
    vps_replica_rollback "$DEPLOY_STATE_FILE"
    _P4B16_RB_RC=$?
    set -e
    if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
      # shellcheck source=lib/vps-release-attestation-integration.lib.sh
      source "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh"
      if vps_p4b16_is_partial_success_rc "$_P4B16_RB_RC"; then
        echo "==> Rollback replicas restored; P4B16 attestation reconciliation required (exit ${_P4B16_RB_RC})" >&2
      elif ! vps_p4b16_rollback_runtime_ok "$_P4B16_RB_RC"; then
        if declare -F vps_vo5c_log_unsafe_rollback_containment >/dev/null; then
          vps_vo5c_log_unsafe_rollback_containment "deploy_verify_fail_rollback_blocked"
        fi
      fi
    elif [[ "$_P4B16_RB_RC" -ne 0 ]]; then
      if declare -F vps_vo5c_log_unsafe_rollback_containment >/dev/null; then
        vps_vo5c_log_unsafe_rollback_containment "deploy_verify_fail_rollback_blocked"
      fi
    fi
  fi
  exit 1
fi

echo "==> Multi-replica deploy verification PASS"

P4B16_ATTEST_RC=0
if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
  # shellcheck source=lib/vps-release-attestation-integration.lib.sh
  source "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh"
  set +e
  vps_p4b16_publish_after_deploy_verify "$RELEASE_OPS_DIR" "$RELEASE_DIR" "$TARGET_SHA"
  P4B16_ATTEST_RC=$?
  set -e
else
  echo "WARN: release ops tree lacks P4B16 attestation integration — legacy path (not attestation-protected)" >&2
fi
if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
  if vps_p4b16_is_partial_success_rc "$P4B16_ATTEST_RC"; then
    echo "==> Deploy finished with PARTIAL_SUCCESS (exit ${P4B16_ATTEST_RC}): replicas healthy; attestation reconciliation required" >&2
    exit "$P4B16_ATTEST_RC"
  fi
  if [[ "$P4B16_ATTEST_RC" -ne 0 ]]; then
    echo "!! ABORT: P4B16 attestation hook failed (exit ${P4B16_ATTEST_RC})" >&2
    exit "$P4B16_ATTEST_RC"
  fi
fi
echo "    TARGET_SHA=${TARGET_SHA}"
echo "    REPLICA_COUNT=${SYNQDRIVE_PRODUCTION_REPLICA_COUNT}"

DEPLOY_APP_VERIFIED=YES
if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
  DEPLOY_ATTESTATION_STATUS=committed
else
  DEPLOY_ATTESTATION_STATUS=legacy_unprotected
fi
MONITORING_REFRESH_STATUS=skipped

if [[ "${MONITORING_AUTO_REFRESH:-auto}" == "auto" ]]; then
  echo "==> Monitoring refresh (Prometheus reload + Grafana dashboards)"
  MONITORING_REFRESH_STATUS=failed
  if bash "$RELEASE_DIR/backend/scripts/ops/vps-refresh-monitoring.sh"; then
    MONITORING_REFRESH_STATUS=ok
  else
    echo "!! WARN: monitoring refresh failed after verified replica deploy — not unqualified success" >&2
  fi
fi

echo "==> DEPLOY_OUTCOME app_verified=${DEPLOY_APP_VERIFIED} attestation=${DEPLOY_ATTESTATION_STATUS} monitoring_refresh=${MONITORING_REFRESH_STATUS}"
echo "Deployed release: ${RELEASE_ID} ($(git -C "$RELEASE_DIR" rev-parse --short HEAD))"

if [[ "$MONITORING_REFRESH_STATUS" == "failed" ]]; then
  _MONITORING_FAIL_RC="$(vps_deploy_monitoring_failure_exit_rc)"
  echo "==> Exit ${_MONITORING_FAIL_RC}: replicas promoted; post-deploy monitoring refresh failed (reconcile manually)" >&2
  exit "${_MONITORING_FAIL_RC}"
fi
