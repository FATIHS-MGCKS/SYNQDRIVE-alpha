#!/usr/bin/env bash
# Controlled billing pricebook release — full non-rolling lifecycle (T1 fail-closed).
#
# Does not replace Owner authorization (OD-RELEASE-AUTH / OD-P3-CUTOVER / DSRG). VPS only when armed.
#
# Phases (documented; no manual gap between scripted segments):
#   P0 preflight_readonly     — billing-pricebook-production-preflight-readonly.sh (+ optional maintenance mode)
#   P1 external_barrier       — operator: billing-pricebook-cutover-external-barrier-enable.sh (before new code)
#   P2 shutdown_verify        — pm2 stop replicas + HOLD-gated verification (legacy mutators manifest)
#   P3 deploy_no_rolling      — SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING migrate/build/boot (no current switch)
#   P4 promote_and_replicas   — ln -sfn current + sequential replica start + health + P4B16 attestation
#   P5 post_smoke              — operator checklist / G01 rehearsal (out of band)
#
# Preflight only (default):
#   bash backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
#
# Full lifecycle (after runbook + Owner gates):
#   SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES \
#   SYNQDRIVE_REQUESTED_DEPLOY_SHA=<40-char> \
#   SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=full \
#   bash backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
#
# Authority: architecture/billing-saas/contracts/LOCK_NAMESPACE_AND_SERIALIZATION.md
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_OPS_DIR="${SCRIPT_DIR}"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"

readonly RUNBOOK_REPO_REF="architecture/billing-saas/evidence/BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md"
PHASE="${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE:-preflight}"

echo "=== Billing pricebook controlled cutover release gate ==="
echo "RUNBOOK_REF=${RUNBOOK_REPO_REF}"
echo "CUTOVER_PHASE=${PHASE}"

run_phase_preflight() {
  echo "==> Phase P0: read-only preflight"
  bash "${SCRIPT_DIR}/billing-pricebook-production-preflight-readonly.sh"
  billing_pricebook_cutover_assert_draining_enabled
}

run_phase_shutdown_verify() {
  echo "==> Phase P2: shutdown verification (HOLD on ambiguity)"
  set +e
  billing_pricebook_cutover_verify_shutdown_complete
  local rc=$?
  set -e
  if [[ "$rc" -eq "${BILLING_CUTOVER_HOLD_EXIT}" ]]; then
    echo "!! HOLD: resolve shutdown ambiguity before migrate (exit ${rc})" >&2
    exit "$rc"
  fi
  if [[ "$rc" -ne 0 ]]; then
    exit "$rc"
  fi
}

run_phase_deploy_no_rolling() {
  echo "==> Phase P3: deploy migrate/build/boot (no rolling, no current switch)"
  if [[ -z "${SYNQDRIVE_REQUESTED_DEPLOY_SHA:-}" ]]; then
    echo "!! ABORT: SYNQDRIVE_REQUESTED_DEPLOY_SHA is required" >&2
    exit 1
  fi
  export SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1
  export SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_INVOKE_DEPLOY=1
  bash "${SCRIPT_DIR}/vps-deploy-release.sh"
}

run_phase_promote_and_replicas() {
  echo "==> Phase P4: promote current + sequential replica start + verify + P4B16"
  if [[ -z "${SYNQDRIVE_REQUESTED_DEPLOY_SHA:-}" ]]; then
    echo "!! ABORT: SYNQDRIVE_REQUESTED_DEPLOY_SHA is required" >&2
    exit 1
  fi
  local release_dir
  release_dir="$(ls -dt /opt/synqdrive/releases/* 2>/dev/null | head -1 || true)"
  if [[ -z "$release_dir" || ! -d "$release_dir/backend" ]]; then
    echo "!! ABORT: cannot resolve latest release dir under /opt/synqdrive/releases" >&2
    exit 1
  fi
  local target_sha
  target_sha="$(git -C "$release_dir" rev-parse HEAD)"
  if [[ "$target_sha" != "$SYNQDRIVE_REQUESTED_DEPLOY_SHA" ]]; then
    echo "!! ABORT: latest release SHA ${target_sha} != REQUESTED_SHA" >&2
    exit 1
  fi

  RELEASE_OPS_DIR="${release_dir}/backend/scripts/ops"
  # shellcheck source=vps-production-replica-topology.config.sh
  source "${RELEASE_OPS_DIR}/vps-production-replica-topology.config.sh"
  # shellcheck source=lib/vps-production-replica.lib.sh
  source "${RELEASE_OPS_DIR}/lib/vps-production-replica.lib.sh"

  DEPLOY_STATE_FILE="${SYNQDRIVE_DEPLOY_STATE_DIR}/billing-cutover-$(date -u +%Y%m%d%H%M%S).env"
  vps_replica_capture_deploy_state "$DEPLOY_STATE_FILE"

  echo "==> Phase P4a: promote /opt/synqdrive/current symlink"
  ln -sfn "$release_dir" /opt/synqdrive/current

  echo "==> Phase P4b: start replica A only"
  vps_replica_restart_one "${SYNQDRIVE_REPLICA_A_PM2_NAME}" || exit 1
  vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_A_PM2_NAME}" "${SYNQDRIVE_REPLICA_A_PORT}" "$target_sha" || exit 1

  if [[ "${SYNQDRIVE_PRODUCTION_REPLICA_COUNT}" -ge 2 ]]; then
    echo "==> Phase P4c: start replica B after A healthy"
    vps_replica_restart_one "${SYNQDRIVE_REPLICA_B_PM2_NAME}" || exit 1
    vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_B_PM2_NAME}" "${SYNQDRIVE_REPLICA_B_PORT}" "$target_sha" || exit 1
  fi

  pm2 save || true

  echo "==> Phase P4d: post-deploy verification"
  vps_replica_verify_post_deploy "$release_dir" "$target_sha" || exit 1

  if [[ -f "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" ]]; then
    # shellcheck source=lib/vps-release-attestation-integration.lib.sh
    source "${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh"
    vps_p4b16_publish_after_deploy_verify "$RELEASE_OPS_DIR" "$release_dir" "$target_sha" || exit "$?"
  else
    echo "!! WARN: P4B16 attestation integration missing on release tree" >&2
  fi

  echo "CUTOVER_PROMOTE=PASS sha=${target_sha:0:12}"
}

case "$PHASE" in
  preflight)
    run_phase_preflight
    echo "CUTOVER_RELEASE_MODE=preflight_only"
    echo "NOTE: enable external barrier (P1) before new code; canonical rolling is forbidden."
    exit 0
    ;;
  shutdown)
    run_phase_preflight
    run_phase_shutdown_verify
    exit 0
    ;;
  deploy)
    if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK:-}" != "YES" ]]; then
      echo "!! ABORT: set SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES" >&2
      exit 1
    fi
    run_phase_preflight
    run_phase_shutdown_verify
    run_phase_deploy_no_rolling
    exit 0
    ;;
  promote)
    if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK:-}" != "YES" ]]; then
      echo "!! ABORT: set SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES" >&2
      exit 1
    fi
    billing_pricebook_cutover_assert_draining_enabled
    run_phase_promote_and_replicas
    exit 0
    ;;
  full)
    if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK:-}" != "YES" ]]; then
      echo "!! ABORT: set SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES after runbook review" >&2
      exit 1
    fi
    run_phase_preflight
    run_phase_shutdown_verify
    run_phase_deploy_no_rolling
    run_phase_promote_and_replicas
    echo "CUTOVER_RELEASE_MODE=full_complete sha=${SYNQDRIVE_REQUESTED_DEPLOY_SHA:0:12}"
    exit 0
    ;;
  *)
    echo "!! ABORT: unknown SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=${PHASE}" >&2
    exit 1
    ;;
esac