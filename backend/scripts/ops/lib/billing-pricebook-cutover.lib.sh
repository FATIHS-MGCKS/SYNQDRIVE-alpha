#!/usr/bin/env bash
# Billing pricebook controlled cutover guards (CUTOVER-503 / G01).
# Library only — no production side effects unless called from an acknowledged entrypoint.

billing_pricebook_cutover_backend_env() {
  echo "${BACKEND_ENV:-/opt/synqdrive/shared/backend.env}"
}

billing_pricebook_cutover_assert_draining_enabled() {
  local env_file
  env_file="$(billing_pricebook_cutover_backend_env)"
  if [[ ! -f "$env_file" ]]; then
    echo "BILLING_CUTOVER_GUARD=FAIL reason=backend_env_missing" >&2
    return 1
  fi
  local val
  val="$(grep -m1 '^BILLING_PRICEBOOK_MUTATIONS_DRAINING=' "$env_file" 2>/dev/null | cut -d= -f2- | tr -d '"' | tr -d '[:space:]')" || true
  if [[ "$val" != "true" ]]; then
    echo "BILLING_CUTOVER_GUARD=FAIL reason=draining_flag_not_true (expected BILLING_PRICEBOOK_MUTATIONS_DRAINING=true)" >&2
    return 1
  fi
  echo "BILLING_CUTOVER_GUARD=draining_enabled"
  return 0
}

billing_pricebook_cutover_replica_names() {
  echo "${SYNQDRIVE_REPLICA_A_PM2_NAME:-synqdrive} ${SYNQDRIVE_REPLICA_B_PM2_NAME:-synqdrive-b}"
}

billing_pricebook_cutover_assert_replicas_stopped() {
  if ! command -v pm2 >/dev/null 2>&1; then
    echo "BILLING_CUTOVER_GUARD=WARN reason=pm2_not_installed" >&2
    return 1
  fi
  local name status
  for name in $(billing_pricebook_cutover_replica_names); do
    status="$(pm2 pid "$name" 2>/dev/null || true)"
    if [[ -n "$status" && "$status" != "0" ]]; then
      echo "BILLING_CUTOVER_GUARD=FAIL reason=replica_running pm2=${name}" >&2
      return 1
    fi
  done
  echo "BILLING_CUTOVER_GUARD=replicas_stopped"
  return 0
}