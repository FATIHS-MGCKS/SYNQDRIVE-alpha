#!/usr/bin/env bash
# Billing pricebook controlled cutover guards (CUTOVER-503 / G01 / T1 fail-closed).
# Library only — no production side effects unless called from an acknowledged entrypoint.

BILLING_CUTOVER_HOLD_EXIT=47
BILLING_CUTOVER_GUARD_FAIL_EXIT=42
BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT=43

billing_pricebook_cutover_ops_dir() {
  echo "${BILLING_CUTOVER_OPS_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
}

billing_pricebook_cutover_backend_env() {
  echo "${BACKEND_ENV:-/opt/synqdrive/shared/backend.env}"
}

billing_pricebook_cutover_migration_manifest_path() {
  echo "$(billing_pricebook_cutover_ops_dir)/billing-pricebook-cutover-p2-p5-migrations.manifest"
}

billing_pricebook_cutover_first_cutover_armed() {
  local env_file val
  env_file="$(billing_pricebook_cutover_backend_env)"
  if [[ ! -f "$env_file" ]]; then
    return 1
  fi
  val="$(grep -m1 '^SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=' "$env_file" 2>/dev/null | cut -d= -f2- | tr -d '"' | tr -d '[:space:]')" || true
  [[ "$val" == "true" || "$val" == "1" || "$val" == "yes" ]]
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

billing_pricebook_cutover_replica_ports() {
  echo "${SYNQDRIVE_REPLICA_A_PORT:-3001} ${SYNQDRIVE_REPLICA_B_PORT:-3002}"
}

billing_pricebook_cutover_log_hold() {
  echo "BILLING_CUTOVER_SHUTDOWN=HOLD reason=$*" >&2
}

billing_pricebook_cutover_assert_operator_identity() {
  if [[ "${SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK:-0}" == "1" ]]; then
    return 0
  fi
  local expected="${SYNQDRIVE_BILLING_CUTOVER_EXPECTED_USER:-synqdrive-admin}"
  local actual
  actual="$(id -un 2>/dev/null || echo UNKNOWN)"
  if [[ "$actual" != "$expected" ]]; then
    billing_pricebook_cutover_log_hold "unexpected_operator_user expected=${expected} actual=${actual}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  return 0
}

billing_pricebook_cutover_pm2_app_field() {
  local name=$1
  local field=$2
  pm2 jlist 2>/dev/null | node -e "
    let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
      try{
        const apps=JSON.parse(d);
        const app=apps.find(x=>x.name==='${name}');
        if(!app){console.log('');return}
        const st=app.pm2_env?.status||'';
        if('${field}'==='status') console.log(st);
        else if('${field}'==='pid') console.log(app.pid||'');
        else console.log('');
      }catch{console.log('')}
    })"
}

billing_pricebook_cutover_assert_replicas_stopped() {
  if ! billing_pricebook_cutover_assert_operator_identity; then
    return "$?"
  fi
  if ! command -v pm2 >/dev/null 2>&1; then
    billing_pricebook_cutover_log_hold "pm2_not_installed"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  local jlist_rc=0
  pm2 jlist >/dev/null 2>&1 || jlist_rc=$?
  if [[ "$jlist_rc" -ne 0 ]]; then
    billing_pricebook_cutover_log_hold "pm2_jlist_failed rc=${jlist_rc}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi

  local name status pid port
  for name in $(billing_pricebook_cutover_replica_names); do
    if ! pm2 describe "$name" >/dev/null 2>&1; then
      billing_pricebook_cutover_log_hold "pm2_describe_failed name=${name}"
      return "${BILLING_CUTOVER_HOLD_EXIT}"
    fi
    status="$(billing_pricebook_cutover_pm2_app_field "$name" status)"
    pid="$(billing_pricebook_cutover_pm2_app_field "$name" pid)"
    case "$status" in
      stopped|"") ;;
      online|launching|stopping|errored|unknown)
        if [[ -n "$pid" && "$pid" != "0" ]]; then
          echo "BILLING_CUTOVER_GUARD=FAIL reason=replica_running pm2=${name} status=${status} pid=${pid}" >&2
          return 1
        fi
        if [[ "$status" == "online" || "$status" == "launching" || "$status" == "stopping" ]]; then
          echo "BILLING_CUTOVER_GUARD=FAIL reason=replica_running pm2=${name} status=${status}" >&2
          return 1
        fi
        billing_pricebook_cutover_log_hold "pm2_unknown_state name=${name} status=${status}"
        return "${BILLING_CUTOVER_HOLD_EXIT}"
        ;;
      *)
        billing_pricebook_cutover_log_hold "pm2_unknown_state name=${name} status=${status}"
        return "${BILLING_CUTOVER_HOLD_EXIT}"
        ;;
    esac
  done

  for port in $(billing_pricebook_cutover_replica_ports); do
    if ss -tlnp 2>/dev/null | grep -qE ":${port}([^0-9]|$)"; then
      echo "BILLING_CUTOVER_GUARD=FAIL reason=api_port_listening port=${port}" >&2
      return 1
    fi
  done

  echo "BILLING_CUTOVER_GUARD=replicas_stopped"
  return 0
}

billing_pricebook_cutover_verify_legacy_mutators_documented() {
  local manifest ops
  ops="$(billing_pricebook_cutover_ops_dir)"
  manifest="${ops}/billing-pricebook-cutover-legacy-mutators.manifest"
  if [[ ! -f "$manifest" ]]; then
    billing_pricebook_cutover_log_hold "legacy_mutators_manifest_missing"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  local line count=0
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%#*}"
    line="$(echo "$line" | tr -d '[:space:]')"
    [[ -z "$line" ]] && continue
    count=$((count + 1))
    echo "BILLING_CUTOVER_LEGACY_MUTATOR_DOCUMENTED=${line}"
  done <"$manifest"
  if [[ "$count" -lt 1 ]]; then
    billing_pricebook_cutover_log_hold "legacy_mutators_manifest_empty"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  return 0
}

billing_pricebook_cutover_verify_shutdown_complete() {
  echo "==> Billing cutover shutdown verification (fail-closed HOLD on ambiguity)"
  if ! billing_pricebook_cutover_verify_legacy_mutators_documented; then
    return "$?"
  fi
  if ! billing_pricebook_cutover_assert_replicas_stopped; then
    return "$?"
  fi

  local retry_after
  retry_after="$(grep -m1 '^BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS=' "$(billing_pricebook_cutover_backend_env)" 2>/dev/null | cut -d= -f2- | tr -d '"' | tr -d '[:space:]')" || true
  retry_after="${retry_after:-300}"
  echo "BILLING_CUTOVER_DRAIN_TIMER_SECONDS=${retry_after}"
  echo "BILLING_CUTOVER_SHUTDOWN=PASS"
  return 0
}

billing_pricebook_cutover_parse_pending_manifest_hits() {
  local status_text=$1
  local manifest
  manifest="$(billing_pricebook_cutover_migration_manifest_path)"
  if [[ ! -f "$manifest" ]]; then
    echo "BILLING_CUTOVER_MIGRATION_MANIFEST=MISSING" >&2
    return 2
  fi
  local hits=0
  local line
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%#*}"
    line="$(echo "$line" | tr -d '[:space:]')"
    [[ -z "$line" ]] && continue
    if grep -qF "$line" <<<"$status_text"; then
      echo "BILLING_CUTOVER_PENDING_MIGRATION=${line}" >&2
      hits=$((hits + 1))
    fi
  done <"$manifest"
  echo "$hits"
}

billing_pricebook_cutover_prisma_cli() {
  local release_dir=${1:-}
  local backend_dir="${release_dir}/backend"
  local candidates=(
    "${backend_dir}/node_modules/.bin/prisma"
    "${SYNQDRIVE_CURRENT_LINK:-/opt/synqdrive/current}/backend/node_modules/.bin/prisma"
  )
  local c
  for c in "${candidates[@]}"; do
    if [[ -x "$c" ]]; then
      echo "$c"
      return 0
    fi
  done
  if command -v npx >/dev/null 2>&1; then
    echo "npx:prisma"
    return 0
  fi
  return 1
}

billing_pricebook_cutover_pending_billing_migrations() {
  local release_dir=${1:-}
  local backend_dir="${release_dir}/backend"
  local env_file
  env_file="$(billing_pricebook_cutover_backend_env)"

  if [[ ! -d "$backend_dir" ]]; then
    echo "BILLING_CUTOVER_PREFLIGHT=FAIL reason=release_backend_missing" >&2
    return 2
  fi
  if [[ ! -f "$env_file" ]]; then
    echo "BILLING_CUTOVER_PREFLIGHT=FAIL reason=backend_env_missing" >&2
    return 2
  fi

  local prisma_cli
  if ! prisma_cli="$(billing_pricebook_cutover_prisma_cli "$release_dir")"; then
    echo "BILLING_CUTOVER_PREFLIGHT=FAIL reason=prisma_cli_missing" >&2
    return 2
  fi

  local status_text rc=0
  if [[ "$prisma_cli" == "npx:prisma" ]]; then
    status_text="$(
      bash -lc "set -a; source '${env_file}'; set +a; cd '${backend_dir}' && npx prisma migrate status 2>&1" || rc=$?
    )"
  else
    status_text="$(
      bash -lc "set -a; source '${env_file}'; set +a; '${prisma_cli}' migrate status --schema '${backend_dir}/prisma/schema.prisma' 2>&1" || rc=$?
    )"
  fi
  if [[ "$rc" -ne 0 ]]; then
    echo "BILLING_CUTOVER_PREFLIGHT=FAIL reason=prisma_migrate_status_failed" >&2
    printf '%s\n' "$status_text" >&2
    return 2
  fi

  if grep -qiE 'Database schema is up to date|No pending migrations' <<<"$status_text"; then
    echo "BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=0"
    return 0
  fi

  local hits
  hits="$(billing_pricebook_cutover_parse_pending_manifest_hits "$status_text")"
  if [[ "$hits" -gt 0 ]]; then
    echo "BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=${hits}"
    return 0
  fi

  if grep -qiE 'not yet been applied|Following migration' <<<"$status_text"; then
    echo "BILLING_CUTOVER_PREFLIGHT=WARN reason=unclassified_pending_migrations" >&2
    printf '%s\n' "$status_text" >&2
  fi
  echo "BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=0"
  return 0
}

billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed() {
  local release_dir=$1
  if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING:-0}" == "1" ]]; then
    return 0
  fi

  if billing_pricebook_cutover_first_cutover_armed; then
    echo "BILLING_CUTOVER_ROLLING=FORBIDDEN reason=first_cutover_armed_env_flag" >&2
    echo "!! ABORT: SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED is set — use vps-billing-pricebook-cutover-release.sh (no canonical rolling)" >&2
    return "${BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT}"
  fi

  local pending_hits=0
  local pending_out
  pending_out="$(billing_pricebook_cutover_pending_billing_migrations "$release_dir")" || return "$?"
  while IFS= read -r line; do
    echo "$line"
    if [[ "$line" =~ ^BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=([0-9]+)$ ]]; then
      pending_hits="${BASH_REMATCH[1]}"
    fi
  done <<<"$pending_out"

  if [[ "$pending_hits" -gt 0 ]]; then
    echo "BILLING_CUTOVER_ROLLING=FORBIDDEN reason=pending_billing_p2_p5_migrations count=${pending_hits}" >&2
    echo "!! ABORT: billing pricebook P2–P5 migrations pending — canonical rolling deploy forbidden (T1)" >&2
    return "${BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT}"
  fi

  echo "BILLING_CUTOVER_ROLLING=ALLOWED"
  return 0
}

billing_pricebook_cutover_external_barrier_state_dir() {
  echo "${SYNQDRIVE_SHARED_ROOT:-/opt/synqdrive/shared}/state/billing-pricebook-cutover"
}

billing_pricebook_cutover_external_barrier_enabled_marker() {
  echo "$(billing_pricebook_cutover_external_barrier_state_dir)/external-503-barrier.enabled"
}