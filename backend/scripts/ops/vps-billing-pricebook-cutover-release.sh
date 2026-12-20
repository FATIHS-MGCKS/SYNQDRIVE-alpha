#!/usr/bin/env bash
# Billing pricebook controlled cutover — enforceable phase executor (T1 fail-closed, non-rolling).
#
# Runs ONLY from the hash-verified bootstrap tree (never from /opt/synqdrive/current):
#   sudo -n -H /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh <subcommand> ...
# Effective user must be root with SUDO_USER=synqdrive-admin (replicas live under the ROOT PM2 daemon).
#
# Subcommands
#   status                         read-only snapshot (never mutates)
#   preflight --sha SHA            read-only checks (no state written)
#   begin --sha SHA --ack YES      preflight + create cutover state (window token) for exactly this SHA
#   barrier-on                     enable + verify nginx external CUTOVER-503 barrier (GET 200 / mutations 503)
#   drain-flag                     set BILLING_PRICEBOOK_MUTATIONS_DRAINING=true (+Retry-After) in backend.env; start drain timer
#   drain-wait                     block until Retry-After seconds elapsed since drain-flag
#   contain                        pm2 stop replicas under ROOT PM2 + verify (ports free, no other principal)
#   migrate                        backup + migrate + build + boot-check via candidate vps-deploy-release.sh (NO current switch)
#   promote                        ln current, start replica A then B, verify, P4B16 attestation
#   full --sha SHA --ack YES       begin -> barrier-on -> drain-flag -> drain-wait -> contain -> migrate -> promote
#   finish --smoke-ack YES         restore env flags, rolling env reload, disable barrier, verify off, close window
#   abort                          before migrate only: restart old replicas, restore env, disable barrier
#
# Every mutating subcommand re-checks recorded prerequisite phases for the same deploy SHA (fail-closed).
# Authority: architecture/billing-saas/evidence/BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BILLING_CUTOVER_OPS_DIR="${SCRIPT_DIR}"
# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover.lib.sh"
# shellcheck source=lib/billing-pricebook-cutover-nginx-barrier.lib.sh
source "${SCRIPT_DIR}/lib/billing-pricebook-cutover-nginx-barrier.lib.sh"

readonly RUNBOOK_REPO_REF="architecture/billing-saas/evidence/BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md"
SUBCMD="${1:-}"
[[ $# -gt 0 ]] && shift

REQUESTED_SHA=""
ACK=""
SMOKE_ACK=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --sha) REQUESTED_SHA="${2:-}"; shift 2 ;;
    --ack) ACK="${2:-}"; shift 2 ;;
    --smoke-ack) SMOKE_ACK="${2:-}"; shift 2 ;;
    *) echo "!! ABORT: unknown argument $1" >&2; exit 1 ;;
  esac
done

die() { echo "!! ABORT: $*" >&2; exit 1; }

health_url() { echo "${SYNQDRIVE_EXTERNAL_HEALTH_URL:-https://app.synqdrive.eu/api/v1/health}"; }

require_sha() {
  [[ "$REQUESTED_SHA" =~ ^[0-9a-f]{40}$ ]] || die "--sha must be a 40-char lowercase hex commit"
}

require_ack() {
  [[ "$ACK" == "YES" ]] || die "mutating phase requires --ack YES (after runbook review and Owner authorization)"
}

state_sha() { billing_pricebook_cutover_state_get CUTOVER_SHA 2>/dev/null || true; }

# Phases other than begin/full/status/preflight take the SHA from state; an explicit --sha must match it.
resolve_sha_from_state() {
  local s
  s="$(state_sha)"
  [[ -n "$s" ]] || die "no cutover state — run begin --sha <SHA> --ack YES first"
  if [[ -n "$REQUESTED_SHA" && "$REQUESTED_SHA" != "$s" ]]; then
    die "--sha ${REQUESTED_SHA:0:12} does not match cutover state ${s:0:12}"
  fi
  REQUESTED_SHA="$s"
}

assert_not_finished() {
  if billing_pricebook_cutover_state_has_phase FINISHED; then die "cutover window already finished"; fi
  if billing_pricebook_cutover_state_has_phase ABORTED; then die "cutover window was aborted"; fi
}

# ----------------------------------------------------------------------------------------------
cmd_status() {
  echo "=== billing cutover status (read-only) ==="
  echo "BOOTSTRAP_OPS_DIR=${SCRIPT_DIR}"
  echo "OPERATOR=$(id -un) SUDO_USER=${SUDO_USER:-none}"
  echo "CURRENT_SHA=$(git -C "${SYNQDRIVE_CURRENT_LINK:-/opt/synqdrive/current}" rev-parse HEAD 2>/dev/null || echo UNKNOWN)"
  local f; f="$(billing_pricebook_cutover_state_file)"
  if [[ -f "$f" ]]; then
    echo "--- cutover state (${f}) ---"
    grep -E '^(CUTOVER_ID|CUTOVER_SHA|PHASE_|RELEASE_DIR|WINDOW_EXPIRES_EPOCH|DRAIN_STARTED_EPOCH)' "$f" || true
  else
    echo "CUTOVER_STATE=absent"
  fi
  if [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]]; then
    echo "EXTERNAL_BARRIER_MARKER=ENABLED since $(cat "$(billing_pricebook_cutover_external_barrier_enabled_marker)")"
  else
    echo "EXTERNAL_BARRIER_MARKER=absent"
  fi
  echo "BILLING_PRICEBOOK_MUTATIONS_DRAINING=$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING || echo unset)"
  echo "PM2_HOME=$(billing_pricebook_cutover_pm2_home)"
  local home; home="$(billing_pricebook_cutover_pm2_home)"
  if billing_pricebook_cutover_pm2_daemon_alive "$home"; then
    billing_pricebook_cutover_pm2_table "$home" | sed 's/^/PM2_ROOT_REPLICA /' || true
  else
    echo "PM2_ROOT_DAEMON=not_running"
  fi
  local port
  for port in $(billing_pricebook_cutover_replica_ports); do
    if ss -tlnp 2>/dev/null | grep -qE ":${port}([^0-9]|$)"; then echo "PORT_${port}=listening"; else echo "PORT_${port}=free"; fi
  done
}

# ----------------------------------------------------------------------------------------------
run_preflight_checks() {
  echo "==> P0 read-only preflight"
  billing_pricebook_cutover_assert_operator_identity || exit "$?"
  require_sha

  local env_file; env_file="$(billing_pricebook_cutover_backend_env)"
  [[ -f "$env_file" ]] || die "backend.env missing (${env_file})"

  local cur_sha
  cur_sha="$(git -C "${SYNQDRIVE_CURRENT_LINK:-/opt/synqdrive/current}" rev-parse HEAD 2>/dev/null || echo UNKNOWN)"
  echo "DEPLOYED_BACKEND_SHA=${cur_sha}"
  echo "REQUESTED_DEPLOY_SHA=${REQUESTED_SHA}"

  if [[ -f "$(billing_pricebook_cutover_state_file)" ]] \
    && ! billing_pricebook_cutover_state_has_phase FINISHED && ! billing_pricebook_cutover_state_has_phase ABORTED \
    && [[ "${BILLING_CUTOVER_PREFLIGHT_STATE_ALLOWED:-0}" != "1" ]]; then
    die "an unfinished cutover state exists — run status; finish or abort it first"
  fi

  if [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]] \
    && [[ "${BILLING_CUTOVER_PREFLIGHT_STATE_ALLOWED:-0}" != "1" ]]; then
    die "external barrier marker already present before window start"
  fi

  local dr; dr="$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING || true)"
  if [[ "$dr" == "true" && "${BILLING_CUTOVER_PREFLIGHT_STATE_ALLOWED:-0}" != "1" ]]; then
    die "BILLING_PRICEBOOK_MUTATIONS_DRAINING already true before window start"
  fi

  local code
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$(health_url)" 2>/dev/null || echo 000)"
  [[ "$code" == "200" ]] || die "external health GET != 200 (got ${code}) at $(health_url)"
  echo "EXTERNAL_HEALTH=PASS"

  barrier_nginx_test >/dev/null 2>&1 || die "nginx -t fails on baseline (fix before window)"
  local site; site="$(barrier_site_path)"
  [[ -f "$site" ]] || die "nginx site missing: ${site}"
  barrier_render_site_with_include "$site" "$(barrier_server_path)" >/dev/null \
    || die "nginx site has no proxy server{} block the barrier can attach to"
  echo "NGINX_BARRIER_INSTALL_MODEL=PASS site=${site}"

  local home; home="$(billing_pricebook_cutover_pm2_home)"
  if billing_pricebook_cutover_pm2_daemon_alive "$home"; then
    billing_pricebook_cutover_pm2_table "$home" | sed 's/^/PM2_ROOT_REPLICA /'
  else
    die "root PM2 daemon not running (home=${home})"
  fi

  local pending_out pending
  pending_out="$(billing_pricebook_cutover_pending_billing_migrations "" 2>&1)" || { printf '%s\n' "$pending_out" >&2; die "cannot determine applied migrations (fail-closed)"; }
  printf '%s\n' "$pending_out"
  pending="$(sed -n 's/^BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=//p' <<<"$pending_out" | tail -1)"
  if [[ "${pending:-0}" -eq 0 && "${BILLING_CUTOVER_ALLOW_NO_PENDING:-0}" != "1" ]]; then
    die "no pending P2–P5 billing migrations on production DB — cutover path not required; use canonical deploy"
  fi

  local disk; disk="$(df / | tail -1 | awk '{print $5}' | tr -d '%')"
  [[ "$disk" -lt 85 ]] || die "root filesystem ${disk}% full"
  echo "BILLING_CUTOVER_PREFLIGHT=PASS pending=${pending:-0}"
}

cmd_preflight() {
  run_preflight_checks
  echo "CUTOVER_RELEASE_MODE=preflight_only"
}

cmd_begin() {
  require_sha; require_ack
  run_preflight_checks
  local cid now max
  cid="$(date -u +%Y%m%dT%H%M%SZ)-${REQUESTED_SHA:0:12}"
  now="$(date -u +%s)"
  max="${SYNQDRIVE_BILLING_CUTOVER_WINDOW_MAX_SECONDS:-21600}"
  rm -f "$(billing_pricebook_cutover_state_file)"
  billing_pricebook_cutover_state_set CUTOVER_ID "$cid"
  billing_pricebook_cutover_state_set CUTOVER_SHA "$REQUESTED_SHA"
  billing_pricebook_cutover_state_set WINDOW_EXPIRES_EPOCH "$((now + max))"
  billing_pricebook_cutover_state_set BOOTSTRAP_OPS_DIR "$SCRIPT_DIR"
  billing_pricebook_cutover_state_set OPERATOR "${SUDO_USER:-unknown}"
  billing_pricebook_cutover_state_mark_phase PREFLIGHT
  billing_pricebook_cutover_state_mark_phase BEGIN
  echo "CUTOVER_BEGIN=PASS id=${cid} sha=${REQUESTED_SHA:0:12} window_seconds=${max}"
}

cmd_barrier_on() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN || exit "$?"
  if billing_pricebook_cutover_state_has_phase BARRIER; then echo "BARRIER already ON (idempotent)"; return 0; fi
  echo "==> P1 external nginx barrier"
  local ra; ra="$(billing_pricebook_cutover_retry_after_seconds)"
  BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS="$ra" bash "${SCRIPT_DIR}/billing-pricebook-cutover-external-barrier-enable.sh" \
    || { echo "!! HOLD: barrier enable/verify failed — nothing else was changed" >&2; exit "${BILLING_CUTOVER_HOLD_EXIT}"; }
  billing_pricebook_cutover_state_mark_phase BARRIER
}

cmd_drain_flag() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER || exit "$?"
  if billing_pricebook_cutover_state_has_phase DRAIN_FLAG; then echo "DRAIN_FLAG already set (idempotent)"; return 0; fi
  echo "==> P2a drain flag (read by candidate binaries; old binaries are covered by the external barrier)"
  local ra; ra="$(billing_pricebook_cutover_retry_after_seconds)"
  billing_pricebook_cutover_backend_env_set BILLING_PRICEBOOK_MUTATIONS_DRAINING true
  billing_pricebook_cutover_backend_env_set BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS "$ra"
  billing_pricebook_cutover_state_set DRAIN_STARTED_EPOCH "$(date -u +%s)"
  billing_pricebook_cutover_state_set DRAIN_SECONDS "${BILLING_CUTOVER_DRAIN_SECONDS_OVERRIDE:-$ra}"
  billing_pricebook_cutover_assert_draining_enabled
  billing_pricebook_cutover_state_mark_phase DRAIN_FLAG
}

cmd_drain_wait() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER DRAIN_FLAG || exit "$?"
  if billing_pricebook_cutover_state_has_phase DRAIN_WAIT; then echo "DRAIN_WAIT already complete (idempotent)"; return 0; fi
  local started secs now remaining
  started="$(billing_pricebook_cutover_state_get DRAIN_STARTED_EPOCH)"
  secs="$(billing_pricebook_cutover_state_get DRAIN_SECONDS)"
  if billing_cutover_harness && [[ -n "${BILLING_CUTOVER_DRAIN_SECONDS_OVERRIDE:-}" ]]; then secs="$BILLING_CUTOVER_DRAIN_SECONDS_OVERRIDE"; fi
  echo "==> P2b drain wait (${secs}s after drain flag; in-flight mutations finish or receive 503/Retry-After)"
  while :; do
    now="$(date -u +%s)"
    remaining=$(( started + secs - now ))
    [[ "$remaining" -le 0 ]] && break
    echo "BILLING_CUTOVER_DRAIN_REMAINING_SECONDS=${remaining}"
    sleep "$(( remaining < 15 ? remaining : 15 ))"
  done
  billing_pricebook_cutover_assert_draining_enabled >/dev/null || die "drain flag lost during wait"
  [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]] || die "external barrier marker lost during wait"
  billing_pricebook_cutover_state_mark_phase DRAIN_WAIT
  echo "BILLING_CUTOVER_DRAIN_WAIT=PASS"
}

cmd_contain() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT || exit "$?"
  if billing_pricebook_cutover_state_has_phase CONTAINED; then
    billing_pricebook_cutover_verify_shutdown_complete || exit "$?"
    echo "CONTAINED already recorded (re-verified)"; return 0
  fi
  echo "==> P2c process containment (root PM2 stop + HOLD-gated verify)"
  billing_pricebook_cutover_verify_legacy_mutators_documented || exit "$?"
  billing_pricebook_cutover_stop_replicas || exit "$?"
  billing_pricebook_cutover_verify_shutdown_complete || exit "$?"
  billing_pricebook_cutover_state_mark_phase CONTAINED
}

cmd_migrate() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED || exit "$?"
  if billing_pricebook_cutover_state_has_phase MIGRATED; then echo "MIGRATED already recorded (idempotent)"; return 0; fi
  if billing_pricebook_cutover_state_has_phase MIGRATE_STARTED; then
    echo "!! HOLD: a previous migrate attempt started but did not complete — see recovery runbook (Class B); do not re-run blindly" >&2
    exit "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  echo "==> P3 migrate/build/boot-check (no current switch, no rolling)"
  billing_pricebook_cutover_verify_shutdown_complete || exit "$?"
  billing_pricebook_cutover_assert_draining_enabled || exit "$BILLING_CUTOVER_GUARD_FAIL_EXIT"
  [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]] || die "external barrier marker absent before migrate"

  local deploy_script="${SCRIPT_DIR}/vps-deploy-release.sh" log rc
  if billing_cutover_harness && [[ -n "${BILLING_CUTOVER_DEPLOY_SCRIPT:-}" ]]; then deploy_script="$BILLING_CUTOVER_DEPLOY_SCRIPT"; fi
  [[ -f "$deploy_script" ]] || die "deploy script missing: ${deploy_script}"

  billing_pricebook_cutover_state_set WINDOW_EXECUTOR_PID "$$"
  billing_pricebook_cutover_state_mark_phase MIGRATE_STARTED
  log="$(billing_pricebook_cutover_state_dir)/migrate-$(billing_pricebook_cutover_state_get CUTOVER_ID).log"
  : >"$log"; chmod 600 "$log"
  set +e
  SYNQDRIVE_REQUESTED_DEPLOY_SHA="$REQUESTED_SHA" \
  SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 \
    bash "$deploy_script" 2>&1 | tee "$log"
  rc=${PIPESTATUS[0]}
  set -e
  if [[ "$rc" -ne 0 ]]; then
    echo "!! HOLD: migrate phase failed rc=${rc}. Barrier ON, replicas STOPPED. Do not abort/restart old code if migrations may have applied — follow billing-cutover-recovery-procedures." >&2
    exit "$rc"
  fi
  local rel
  rel="$(sed -n 's/^RELEASE_DIR=//p' "$log" | tail -1)"
  [[ -n "$rel" && -d "${rel}/backend" ]] || die "migrate completed but RELEASE_DIR not reported"
  [[ "$(git -C "$rel" rev-parse HEAD)" == "$REQUESTED_SHA" ]] || die "release dir SHA != requested SHA"
  billing_pricebook_cutover_state_set RELEASE_DIR "$rel"
  billing_pricebook_cutover_state_mark_phase MIGRATED
  echo "BILLING_CUTOVER_MIGRATE=PASS release=${rel}"
}

load_release_replica_libs() {
  local ops=$1
  RELEASE_OPS_DIR="$ops"
  export PM2_HOME="$(billing_pricebook_cutover_pm2_home)"
  # shellcheck disable=SC1091
  source "${ops}/vps-production-replica-topology.config.sh"
  # shellcheck disable=SC1091
  source "${ops}/lib/vps-production-replica.lib.sh"
}

cmd_promote() {
  resolve_sha_from_state; assert_not_finished
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED MIGRATED || exit "$?"
  if billing_pricebook_cutover_state_has_phase ATTESTED; then echo "PROMOTE already complete (idempotent)"; return 0; fi
  echo "==> P4 promote current + replica A -> B + verify + P4B16"
  billing_pricebook_cutover_verify_shutdown_complete || exit "$?"
  [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]] || die "external barrier marker absent before promote"

  local release_dir target_sha
  release_dir="$(billing_pricebook_cutover_state_get RELEASE_DIR)"
  [[ -d "${release_dir}/backend" ]] || die "release dir missing: ${release_dir}"
  target_sha="$(git -C "$release_dir" rev-parse HEAD)"
  [[ "$target_sha" == "$REQUESTED_SHA" ]] || die "release SHA ${target_sha} != requested ${REQUESTED_SHA}"

  load_release_replica_libs "${release_dir}/backend/scripts/ops"
  local deploy_state="${SYNQDRIVE_DEPLOY_STATE_DIR}/billing-cutover-$(date -u +%Y%m%d%H%M%S).env"
  vps_replica_capture_deploy_state "$deploy_state"
  billing_pricebook_cutover_state_set PREVIOUS_RELEASE "$(readlink -f "${SYNQDRIVE_CURRENT_LINK}" 2>/dev/null || true)"
  billing_pricebook_cutover_state_set DEPLOY_STATE_FILE "$deploy_state"

  billing_pricebook_cutover_state_mark_phase PROMOTE_STARTED
  echo "==> P4a promote ${SYNQDRIVE_CURRENT_LINK} -> ${release_dir}"
  ln -sfn "$release_dir" "${SYNQDRIVE_CURRENT_LINK}"

  echo "==> P4b start replica A only"
  vps_replica_restart_one "${SYNQDRIVE_REPLICA_A_PM2_NAME}" || exit 1
  vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_A_PM2_NAME}" "${SYNQDRIVE_REPLICA_A_PORT}" "$target_sha" || exit 1
  if [[ "${SYNQDRIVE_PRODUCTION_REPLICA_COUNT}" -ge 2 ]]; then
    echo "==> P4c start replica B after A healthy"
    vps_replica_restart_one "${SYNQDRIVE_REPLICA_B_PM2_NAME}" || exit 1
    vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_B_PM2_NAME}" "${SYNQDRIVE_REPLICA_B_PORT}" "$target_sha" || exit 1
  fi
  billing_pricebook_cutover_pm2 save >/dev/null || true
  billing_pricebook_cutover_state_mark_phase PROMOTED

  echo "==> P4d post-deploy verification"
  vps_replica_verify_post_deploy "$release_dir" "$target_sha" || exit 1

  local att_lib="${RELEASE_OPS_DIR}/lib/vps-release-attestation-integration.lib.sh" att_rc=0
  if [[ -f "$att_lib" ]]; then
    # shellcheck disable=SC1090
    source "$att_lib"
    set +e
    vps_p4b16_publish_after_deploy_verify "$RELEASE_OPS_DIR" "$release_dir" "$target_sha"
    att_rc=$?
    set -e
    if [[ "$att_rc" -ne 0 ]]; then
      if vps_p4b16_is_partial_success_rc "$att_rc"; then
        echo "==> PARTIAL_SUCCESS (exit ${att_rc}): replicas healthy; P4B16 attestation reconciliation required before finish" >&2
      else
        echo "!! ABORT: P4B16 attestation hook failed (exit ${att_rc})" >&2
      fi
      exit "$att_rc"
    fi
  else
    die "P4B16 attestation integration missing on release tree (refusing unattested cutover)"
  fi
  billing_pricebook_cutover_state_mark_phase ATTESTED
  echo "CUTOVER_PROMOTE=PASS sha=${target_sha:0:12}"
}

cmd_full() {
  require_sha; require_ack
  echo "=== Billing pricebook controlled cutover (full) ==="
  echo "RUNBOOK_REF=${RUNBOOK_REPO_REF}"
  cmd_begin
  cmd_barrier_on
  cmd_drain_flag
  cmd_drain_wait
  cmd_contain
  cmd_migrate
  cmd_promote
  echo "CUTOVER_RELEASE_MODE=full_complete_window_open sha=${REQUESTED_SHA:0:12}"
  echo "NEXT: operator G01/smoke checklist, then: finish --smoke-ack YES (barrier + drain flag remain ON until then)"
}

cmd_finish() {
  resolve_sha_from_state; assert_not_finished
  [[ "$SMOKE_ACK" == "YES" ]] || die "finish requires --smoke-ack YES after G01/smoke checklist passed on promoted release"
  billing_pricebook_cutover_require_phases "$REQUESTED_SHA" PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED MIGRATED PROMOTED ATTESTED || exit "$?"
  echo "==> P7 close window: restore env, reload replicas, disable barrier"
  billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING false
  billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS 300

  local cur_ops="${SYNQDRIVE_CURRENT_LINK:-/opt/synqdrive/current}/backend/scripts/ops" target_sha
  load_release_replica_libs "$cur_ops"
  target_sha="$(vps_replica_release_sha "$(readlink -f "${SYNQDRIVE_CURRENT_LINK}")")"
  [[ "$target_sha" == "$REQUESTED_SHA" ]] || die "current release SHA ${target_sha} != cutover SHA"
  vps_replica_restart_one "${SYNQDRIVE_REPLICA_A_PM2_NAME}" || exit 1
  vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_A_PM2_NAME}" "${SYNQDRIVE_REPLICA_A_PORT}" "$target_sha" || exit 1
  if [[ "${SYNQDRIVE_PRODUCTION_REPLICA_COUNT}" -ge 2 ]]; then
    vps_replica_restart_one "${SYNQDRIVE_REPLICA_B_PM2_NAME}" || exit 1
    vps_replica_wait_healthy "${SYNQDRIVE_REPLICA_B_PM2_NAME}" "${SYNQDRIVE_REPLICA_B_PORT}" "$target_sha" || exit 1
  fi
  billing_pricebook_cutover_pm2 save >/dev/null || true

  bash "${SCRIPT_DIR}/billing-pricebook-cutover-external-barrier-disable.sh" || { rc=$?; [[ "$rc" == "$BARRIER_EXIT_SITE_DRIFT" ]] || exit "$rc"; echo "WARN: site drift after barrier removal — reviewed manually" >&2; }
  billing_pricebook_cutover_barrier_verify off || exit 1
  billing_pricebook_cutover_state_mark_phase FINISHED
  local f; f="$(billing_pricebook_cutover_state_file)"
  mv -f "$f" "$(billing_pricebook_cutover_state_dir)/cutover-state.$(billing_pricebook_cutover_state_get CUTOVER_ID).finished.env"
  echo "CUTOVER_FINISH=PASS sha=${REQUESTED_SHA:0:12}"
}

cmd_abort() {
  resolve_sha_from_state
  if billing_pricebook_cutover_state_has_phase MIGRATE_STARTED; then
    echo "!! HOLD: migrate already started — restarting OLD code against a possibly migrated schema is forbidden (Class B). Follow billing-cutover-recovery-procedures." >&2
    exit "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  echo "==> abort (pre-migrate): restart old replicas, restore env, remove barrier"
  billing_pricebook_cutover_assert_operator_identity || exit "$?"
  local name
  for name in $(billing_pricebook_cutover_replica_names); do
    billing_pricebook_cutover_pm2 restart "$name" --update-env >/dev/null 2>&1 || billing_pricebook_cutover_pm2 start "$name" >/dev/null 2>&1 || true
  done
  if billing_pricebook_cutover_state_has_phase DRAIN_FLAG; then
    billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING false
    billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS 300
  fi
  if billing_pricebook_cutover_state_has_phase BARRIER; then
    bash "${SCRIPT_DIR}/billing-pricebook-cutover-external-barrier-disable.sh" || true
    billing_pricebook_cutover_barrier_verify off || echo "WARN: barrier-off verification failed after abort — check nginx and mutation traffic manually" >&2
  fi
  billing_pricebook_cutover_state_mark_phase ABORTED
  mv -f "$(billing_pricebook_cutover_state_file)" "$(billing_pricebook_cutover_state_dir)/cutover-state.$(billing_pricebook_cutover_state_get CUTOVER_ID).aborted.env"
  echo "CUTOVER_ABORT=PASS (verify health and replica status manually)"
}

case "$SUBCMD" in
  status) cmd_status ;;
  preflight) cmd_preflight ;;
  begin) cmd_begin ;;
  barrier-on) cmd_barrier_on ;;
  drain-flag) cmd_drain_flag ;;
  drain-wait) cmd_drain_wait ;;
  contain) cmd_contain ;;
  migrate) cmd_migrate ;;
  promote) cmd_promote ;;
  full) cmd_full ;;
  finish) cmd_finish ;;
  abort) cmd_abort ;;
  *)
    echo "usage: $0 {status|preflight|begin|barrier-on|drain-flag|drain-wait|contain|migrate|promote|full|finish|abort} [--sha SHA] [--ack YES] [--smoke-ack YES]" >&2
    exit 1
    ;;
esac
