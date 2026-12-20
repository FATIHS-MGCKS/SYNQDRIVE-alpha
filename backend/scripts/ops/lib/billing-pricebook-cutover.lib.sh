#!/usr/bin/env bash
# Billing pricebook controlled cutover guards (CUTOVER-503 / G01 / T1 fail-closed).
# Library only — no production side effects unless called from an acknowledged entrypoint.
#
# Production reality this library is written for (read-only audit 2026-12-20, see DSRG evidence):
#   - API replicas `synqdrive` / `synqdrive-b` run under the ROOT PM2 daemon (PM2_HOME=/root/.pm2, pm2-root.service).
#   - The operator login `synqdrive-admin` owns a second, EMPTY PM2 daemon (/home/synqdrive-admin/.pm2).
#   - Canonical deploys elevate with `sudo -n -H`, so effective user is root and SUDO_USER=synqdrive-admin.
#   => Containment/verification MUST run as root with an explicit PM2_HOME, never as the bare operator login.
#
# Test harness (CI / disposable only): BILLING_CUTOVER_TEST_HARNESS=1 enables identity/state/DB overrides.

BILLING_CUTOVER_HOLD_EXIT=47
BILLING_CUTOVER_GUARD_FAIL_EXIT=42
BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT=43

billing_cutover_harness() { [[ "${BILLING_CUTOVER_TEST_HARNESS:-0}" == "1" ]]; }

billing_pricebook_cutover_ops_dir() {
  echo "${BILLING_CUTOVER_OPS_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
}

billing_pricebook_cutover_backend_env() {
  echo "${BACKEND_ENV:-/opt/synqdrive/shared/backend.env}"
}

billing_pricebook_cutover_migration_manifest_path() {
  echo "$(billing_pricebook_cutover_ops_dir)/billing-pricebook-cutover-p2-p5-migrations.manifest"
}

billing_pricebook_cutover_state_dir() {
  echo "${SYNQDRIVE_SHARED_ROOT:-/opt/synqdrive/shared}/state/billing-pricebook-cutover"
}
billing_pricebook_cutover_external_barrier_state_dir() { billing_pricebook_cutover_state_dir; }
billing_pricebook_cutover_external_barrier_enabled_marker() {
  echo "$(billing_pricebook_cutover_state_dir)/external-503-barrier.enabled"
}
billing_pricebook_cutover_state_file() {
  echo "$(billing_pricebook_cutover_state_dir)/cutover-state.env"
}

# ---------------------------------------------------------------------------
# backend.env helpers (values of secrets are never printed)
# ---------------------------------------------------------------------------
billing_pricebook_cutover_env_get() {
  local key=$1 env_file
  env_file="$(billing_pricebook_cutover_backend_env)"
  [[ -f "$env_file" ]] || return 1
  grep -m1 "^${key}=" "$env_file" 2>/dev/null | cut -d= -f2- | tr -d '"' | tr -d '[:space:]'
}

billing_pricebook_cutover_first_cutover_armed() {
  local val
  val="$(billing_pricebook_cutover_env_get SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED || true)"
  [[ "$val" == "true" || "$val" == "1" || "$val" == "yes" ]]
}

billing_pricebook_cutover_assert_draining_enabled() {
  local env_file val
  env_file="$(billing_pricebook_cutover_backend_env)"
  if [[ ! -f "$env_file" ]]; then
    echo "BILLING_CUTOVER_GUARD=FAIL reason=backend_env_missing" >&2
    return 1
  fi
  val="$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING || true)"
  if [[ "$val" != "true" ]]; then
    echo "BILLING_CUTOVER_GUARD=FAIL reason=draining_flag_not_true (expected BILLING_PRICEBOOK_MUTATIONS_DRAINING=true)" >&2
    return 1
  fi
  echo "BILLING_CUTOVER_GUARD=draining_enabled"
  return 0
}

# Set/replace KEY=VALUE in backend.env. One backup per cutover id; original presence recorded in state.
billing_pricebook_cutover_backend_env_set() {
  local key=$1 value=$2 env_file backup tmp cid
  env_file="$(billing_pricebook_cutover_backend_env)"
  [[ -f "$env_file" ]] || { echo "BILLING_CUTOVER_ENV=FAIL reason=backend_env_missing" >&2; return 1; }
  cid="$(billing_pricebook_cutover_state_get CUTOVER_ID 2>/dev/null || echo manual)"
  backup="${env_file}.bak-billing-cutover-${cid}"
  if [[ ! -f "$backup" ]]; then
    ( umask 077; cp -p "$env_file" "$backup" )
  fi
  if ! billing_pricebook_cutover_state_get "ENV_ORIG_${key}" >/dev/null 2>&1; then
    if grep -q "^${key}=" "$env_file"; then
      billing_pricebook_cutover_state_set "ENV_ORIG_${key}" "PRESENT"
    else
      billing_pricebook_cutover_state_set "ENV_ORIG_${key}" "ABSENT"
    fi
  fi
  tmp="$(mktemp "${env_file}.XXXXXX")"
  cp -p "$env_file" "$tmp"
  if grep -q "^${key}=" "$env_file"; then
    awk -v k="$key" -v v="$value" 'BEGIN{p=k"="} index($0,p)==1 { print k"="v; next } { print }' "$env_file" >"$tmp"
  else
    { cat "$env_file"; [[ -n "$(tail -c1 "$env_file")" ]] && echo; echo "${key}=${value}"; } >"$tmp"
  fi
  mv -f "$tmp" "$env_file"
}

# Restore: remove key if it was ABSENT before this cutover; if it was PRESENT, set to the supplied safe value.
billing_pricebook_cutover_backend_env_restore() {
  local key=$1 present_value=$2 env_file orig tmp
  env_file="$(billing_pricebook_cutover_backend_env)"
  orig="$(billing_pricebook_cutover_state_get "ENV_ORIG_${key}" 2>/dev/null || echo UNKNOWN)"
  case "$orig" in
    ABSENT)
      tmp="$(mktemp "${env_file}.XXXXXX")"
      cp -p "$env_file" "$tmp"
      awk -v k="$key" 'BEGIN{p=k"="} index($0,p)==1 { next } { print }' "$env_file" >"$tmp"
      mv -f "$tmp" "$env_file"
      ;;
    PRESENT|UNKNOWN)
      billing_pricebook_cutover_backend_env_set "$key" "$present_value"
      ;;
  esac
}

# ---------------------------------------------------------------------------
# Cutover state (root-only file; single source for phase ordering + legacy interlock window)
# ---------------------------------------------------------------------------
billing_pricebook_cutover_state_set() {
  local key=$1 value=$2 f tmp
  f="$(billing_pricebook_cutover_state_file)"
  mkdir -p "$(dirname "$f")"
  chmod 700 "$(dirname "$f")" 2>/dev/null || true
  tmp="$(mktemp "${f}.XXXXXX")"
  chmod 600 "$tmp"
  if [[ -f "$f" ]]; then
    awk -v k="$key" 'BEGIN{p=k"="} index($0,p)==1 { next } { print }' "$f" >"$tmp"
  fi
  echo "${key}=${value}" >>"$tmp"
  mv -f "$tmp" "$f"
}

billing_pricebook_cutover_state_get() {
  local key=$1 f
  f="$(billing_pricebook_cutover_state_file)"
  [[ -f "$f" ]] || return 1
  local line
  line="$(grep -m1 "^${key}=" "$f" 2>/dev/null)" || return 1
  echo "${line#*=}"
}

billing_pricebook_cutover_state_has_phase() {
  billing_pricebook_cutover_state_get "PHASE_$1" >/dev/null 2>&1
}

billing_pricebook_cutover_state_mark_phase() {
  billing_pricebook_cutover_state_set "PHASE_$1" "$(date -u +%s)"
}

# Fail-closed phase gate: every listed predecessor phase must be recorded for the same deploy SHA.
billing_pricebook_cutover_require_phases() {
  local sha=$1; shift
  local recorded p
  recorded="$(billing_pricebook_cutover_state_get CUTOVER_SHA 2>/dev/null || true)"
  if [[ -z "$recorded" ]]; then
    echo "BILLING_CUTOVER_PHASE=FAIL reason=no_cutover_state (run: begin --sha <SHA>)" >&2
    return "$BILLING_CUTOVER_GUARD_FAIL_EXIT"
  fi
  if [[ "$recorded" != "$sha" ]]; then
    echo "BILLING_CUTOVER_PHASE=FAIL reason=sha_mismatch state=${recorded:0:12} requested=${sha:0:12}" >&2
    return "$BILLING_CUTOVER_GUARD_FAIL_EXIT"
  fi
  for p in "$@"; do
    if ! billing_pricebook_cutover_state_has_phase "$p"; then
      echo "BILLING_CUTOVER_PHASE=FAIL reason=missing_prerequisite_phase phase=${p}" >&2
      return "$BILLING_CUTOVER_GUARD_FAIL_EXIT"
    fi
  done
  return 0
}

# ---------------------------------------------------------------------------
# Operator / PM2 principal (root PM2 + sudo -n -H; no PM2 under the bare operator login)
# ---------------------------------------------------------------------------
billing_pricebook_cutover_replica_names() {
  echo "${SYNQDRIVE_REPLICA_A_PM2_NAME:-synqdrive} ${SYNQDRIVE_REPLICA_B_PM2_NAME:-synqdrive-b}"
}

billing_pricebook_cutover_replica_ports() {
  echo "${SYNQDRIVE_REPLICA_A_PORT:-3001} ${SYNQDRIVE_REPLICA_B_PORT:-3002}"
}

billing_pricebook_cutover_log_hold() {
  echo "BILLING_CUTOVER_SHUTDOWN=HOLD reason=$*" >&2
}

billing_pricebook_cutover_pm2_home() {
  if billing_cutover_harness && [[ -n "${SYNQDRIVE_BILLING_CUTOVER_PM2_HOME:-}" ]]; then
    echo "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME"
  else
    echo "/root/.pm2"
  fi
}

billing_pricebook_cutover_extra_pm2_homes() {
  if billing_cutover_harness && [[ -n "${SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES+x}" ]]; then
    echo "${SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES}"
  else
    echo "/home/synqdrive-admin/.pm2"
  fi
}

billing_pricebook_cutover_pm2() {
  PM2_HOME="$(billing_pricebook_cutover_pm2_home)" pm2 "$@"
}

# Never let a read-only check spawn a PM2 daemon: require a live pm2.pid.
billing_pricebook_cutover_pm2_daemon_alive() {
  local home=$1 pid
  [[ -f "${home}/pm2.pid" ]] || return 1
  pid="$(tr -d '[:space:]' <"${home}/pm2.pid" 2>/dev/null || true)"
  [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null
}

billing_pricebook_cutover_assert_operator_identity() {
  if billing_cutover_harness && [[ "${SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK:-0}" == "1" ]]; then
    return 0
  fi
  local uid invoker allowed a ok=0
  uid="$(id -u 2>/dev/null || echo -1)"
  if [[ "$uid" != "0" ]]; then
    billing_pricebook_cutover_log_hold "not_root uid=${uid} (run via: sudo -n -H <bootstrap entry> <subcommand>; PM2 replicas live under root PM2)"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  invoker="${SUDO_USER:-}"
  allowed="${SYNQDRIVE_BILLING_CUTOVER_ALLOWED_OPERATORS:-synqdrive-admin}"
  if [[ -z "$invoker" ]]; then
    billing_pricebook_cutover_log_hold "sudo_user_missing (direct root login is not an authorized cutover principal)"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  for a in $allowed; do [[ "$invoker" == "$a" ]] && ok=1; done
  if [[ "$ok" != "1" ]]; then
    billing_pricebook_cutover_log_hold "unauthorized_invoker invoker=${invoker} allowed=${allowed}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  return 0
}

# Prints "name status pid" per replica found in the given PM2 home (read-only; requires live daemon).
billing_pricebook_cutover_pm2_table() {
  local home=$1
  PM2_HOME="$home" pm2 jlist 2>/dev/null | node -e '
    let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{
      try{
        const names=process.argv[1].split(" ");
        for(const a of JSON.parse(d)){
          if(!names.includes(a.name)) continue;
          console.log(a.name, a.pm2_env?.status||"unknown", a.pid||0);
        }
      }catch(e){process.exit(3)}
    })' "$(billing_pricebook_cutover_replica_names)"
}

billing_pricebook_cutover_assert_replicas_stopped() {
  if ! billing_pricebook_cutover_assert_operator_identity; then
    return "$?"
  fi
  if ! command -v pm2 >/dev/null 2>&1; then
    billing_pricebook_cutover_log_hold "pm2_not_installed"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi

  local home table rc=0 name status pid port seen=0
  home="$(billing_pricebook_cutover_pm2_home)"
  if ! billing_pricebook_cutover_pm2_daemon_alive "$home"; then
    billing_pricebook_cutover_log_hold "pm2_daemon_not_running home=${home}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  table="$(billing_pricebook_cutover_pm2_table "$home")" || rc=$?
  if [[ "$rc" -ne 0 ]]; then
    billing_pricebook_cutover_log_hold "pm2_jlist_failed home=${home} rc=${rc}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  # Wrong-principal detector: the operator's own PM2 daemon lists nothing. Replicas must be defined in the root PM2 home.
  if [[ -z "$table" ]]; then
    billing_pricebook_cutover_log_hold "replicas_absent_in_pm2_home home=${home} (wrong PM2 principal or replicas deleted)"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi
  while read -r name status pid; do
    [[ -z "$name" ]] && continue
    seen=$((seen + 1))
    case "$status" in
      stopped) ;;
      online|launching|stopping|waiting*|errored|one-launch-status|unknown|*)
        if [[ "$status" == "errored" && ( -z "$pid" || "$pid" == "0" ) ]]; then
          continue
        fi
        echo "BILLING_CUTOVER_GUARD=FAIL reason=replica_running pm2=${name} status=${status} pid=${pid} pm2_home=${home}" >&2
        return 1
        ;;
    esac
  done <<<"$table"
  if [[ "$seen" -lt 1 ]]; then
    billing_pricebook_cutover_log_hold "replicas_absent_in_pm2_home home=${home}"
    return "${BILLING_CUTOVER_HOLD_EXIT}"
  fi

  local extra
  for extra in $(billing_pricebook_cutover_extra_pm2_homes); do
    [[ -d "$extra" ]] || continue
    billing_pricebook_cutover_pm2_daemon_alive "$extra" || continue
    table="$(billing_pricebook_cutover_pm2_table "$extra")" || {
      billing_pricebook_cutover_log_hold "pm2_jlist_failed home=${extra}"
      return "${BILLING_CUTOVER_HOLD_EXIT}"
    }
    while read -r name status pid; do
      [[ -z "$name" ]] && continue
      if [[ "$status" != "stopped" ]]; then
        echo "BILLING_CUTOVER_GUARD=FAIL reason=replica_running_under_other_pm2_principal pm2=${name} status=${status} pm2_home=${extra}" >&2
        return 1
      fi
    done <<<"$table"
  done

  for port in $(billing_pricebook_cutover_replica_ports); do
    if ss -tlnp 2>/dev/null | grep -qE ":${port}([^0-9]|$)"; then
      echo "BILLING_CUTOVER_GUARD=FAIL reason=api_port_listening port=${port}" >&2
      return 1
    fi
  done

  echo "BILLING_CUTOVER_GUARD=replicas_stopped pm2_home=${home}"
  return 0
}

# pm2 stop (root PM2) for both replicas, then bounded wait until the HOLD-gated verifier passes.
billing_pricebook_cutover_stop_replicas() {
  billing_pricebook_cutover_assert_operator_identity || return "$?"
  command -v pm2 >/dev/null 2>&1 || { billing_pricebook_cutover_log_hold "pm2_not_installed"; return "${BILLING_CUTOVER_HOLD_EXIT}"; }
  local home name status pid table timeout waited=0
  home="$(billing_pricebook_cutover_pm2_home)"
  billing_pricebook_cutover_pm2_daemon_alive "$home" || { billing_pricebook_cutover_log_hold "pm2_daemon_not_running home=${home}"; return "${BILLING_CUTOVER_HOLD_EXIT}"; }
  table="$(billing_pricebook_cutover_pm2_table "$home")" || { billing_pricebook_cutover_log_hold "pm2_jlist_failed"; return "${BILLING_CUTOVER_HOLD_EXIT}"; }
  [[ -n "$table" ]] || { billing_pricebook_cutover_log_hold "replicas_absent_in_pm2_home home=${home}"; return "${BILLING_CUTOVER_HOLD_EXIT}"; }
  while read -r name status pid; do
    [[ -z "$name" ]] && continue
    if [[ "$status" != "stopped" ]]; then
      echo "==> pm2 stop ${name} (PM2_HOME=${home}; no pm2 save — a stopped dump must never be persisted mid-window)"
      billing_pricebook_cutover_pm2 stop "$name" >/dev/null
    fi
  done <<<"$table"

  timeout="${SYNQDRIVE_BILLING_CUTOVER_STOP_TIMEOUT_SECONDS:-120}"
  while :; do
    if billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1; then
      billing_pricebook_cutover_assert_replicas_stopped
      return 0
    fi
    waited=$((waited + 1))
    if [[ "$waited" -ge "$timeout" ]]; then
      billing_pricebook_cutover_assert_replicas_stopped || true
      echo "BILLING_CUTOVER_CONTAIN=HOLD reason=stop_timeout seconds=${timeout}" >&2
      return "${BILLING_CUTOVER_HOLD_EXIT}"
    fi
    sleep 1
  done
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
  echo "BILLING_CUTOVER_SHUTDOWN=PASS"
  return 0
}

billing_pricebook_cutover_retry_after_seconds() {
  local v
  v="$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS || true)"
  [[ "$v" =~ ^[0-9]+$ ]] || v=300
  echo "$v"
}

# ---------------------------------------------------------------------------
# Pending billing migrations — DB truth (psql), NOT `prisma migrate status` exit code
# ---------------------------------------------------------------------------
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

# Prints applied migration names (one per line). Fail-closed: non-zero on any DB error.
billing_pricebook_cutover_applied_migrations() {
  if billing_cutover_harness && [[ -n "${BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE:-}" ]]; then
    [[ -f "$BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE" ]] || return 2
    cat "$BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE"
    return 0
  fi
  local db="${SYNQDRIVE_BILLING_CUTOVER_DB_NAME:-synqdrive}" sql out rc=0
  sql="SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL"
  if [[ "$(id -u)" == "0" ]]; then
    out="$(runuser -u postgres -- psql -d "$db" -v ON_ERROR_STOP=1 -tA -c "$sql" 2>/dev/null)" || rc=$?
  else
    out="$(sudo -n -u postgres psql -d "$db" -v ON_ERROR_STOP=1 -tA -c "$sql" 2>/dev/null)" || rc=$?
  fi
  [[ "$rc" -eq 0 ]] || return 2
  printf '%s\n' "$out"
}

# echo count of manifest migrations that are present in the candidate release (when known) and NOT applied.
billing_pricebook_cutover_pending_billing_migrations() {
  local release_dir=${1:-}
  local manifest applied line count=0 mig_dir=""
  manifest="$(billing_pricebook_cutover_migration_manifest_path)"
  [[ -f "$manifest" ]] || { echo "BILLING_CUTOVER_MIGRATION_MANIFEST=MISSING" >&2; return 2; }
  if [[ -n "$release_dir" && -d "${release_dir}/backend/prisma/migrations" ]]; then
    mig_dir="${release_dir}/backend/prisma/migrations"
  fi
  applied="$(billing_pricebook_cutover_applied_migrations)" || {
    echo "BILLING_CUTOVER_PREFLIGHT=FAIL reason=applied_migrations_query_failed (fail-closed)" >&2
    return 2
  }
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%#*}"
    line="$(echo "$line" | tr -d '[:space:]')"
    [[ -z "$line" ]] && continue
    if [[ -n "$mig_dir" && ! -d "${mig_dir}/${line}" ]]; then
      continue
    fi
    if ! grep -qxF "$line" <<<"$applied"; then
      echo "BILLING_CUTOVER_PENDING_MIGRATION=${line}" >&2
      count=$((count + 1))
    fi
  done <"$manifest"
  echo "BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=${count}"
  return 0
}

# ---------------------------------------------------------------------------
# Legacy rolling-path interlock (reachable from ANY executor tree that sources the candidate libs)
# ---------------------------------------------------------------------------
billing_pricebook_cutover_pid_is_ancestor() {
  local want=$1 cur=$$ ppid
  [[ "$want" =~ ^[0-9]+$ ]] || return 1
  while [[ "$cur" -gt 1 ]]; do
    [[ "$cur" == "$want" ]] && return 0
    ppid="$(awk '{print $4}' "/proc/${cur}/stat" 2>/dev/null || echo 1)"
    [[ "$ppid" =~ ^[0-9]+$ ]] || return 1
    cur="$ppid"
  done
  return 1
}

billing_pricebook_cutover_window_authorized() {
  local sha=$1 f recorded exec_pid expires mode owner now
  f="$(billing_pricebook_cutover_state_file)"
  [[ -f "$f" ]] || { echo "window: no_state" >&2; return 1; }
  if ! billing_cutover_harness; then
    mode="$(stat -c '%a' "$f" 2>/dev/null || echo 000)"
    owner="$(stat -c '%u' "$f" 2>/dev/null || echo 999)"
    if [[ "$mode" != "600" || "$owner" != "0" ]]; then
      echo "window: state_file_not_root_0600" >&2
      return 1
    fi
  fi
  recorded="$(billing_pricebook_cutover_state_get CUTOVER_SHA 2>/dev/null || true)"
  [[ -n "$sha" && "$recorded" == "$sha" ]] || { echo "window: sha_mismatch" >&2; return 1; }
  expires="$(billing_pricebook_cutover_state_get WINDOW_EXPIRES_EPOCH 2>/dev/null || echo 0)"
  now="$(date -u +%s)"
  [[ "$expires" =~ ^[0-9]+$ && "$now" -lt "$expires" ]] || { echo "window: expired" >&2; return 1; }
  exec_pid="$(billing_pricebook_cutover_state_get WINDOW_EXECUTOR_PID 2>/dev/null || true)"
  if ! billing_pricebook_cutover_pid_is_ancestor "$exec_pid"; then
    echo "window: caller_not_descended_from_cutover_executor pid=${exec_pid:-none}" >&2
    return 1
  fi
  local p
  for p in PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED; do
    billing_pricebook_cutover_state_has_phase "$p" || { echo "window: missing_phase=${p}" >&2; return 1; }
  done
  [[ -f "$(billing_pricebook_cutover_external_barrier_enabled_marker)" ]] || { echo "window: external_barrier_marker_absent" >&2; return 1; }
  billing_pricebook_cutover_assert_draining_enabled >/dev/null 2>&1 || { echo "window: draining_flag_not_true" >&2; return 1; }
  billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || { echo "window: replicas_not_stopped" >&2; return 1; }
  return 0
}

# Entry point used by vps-deploy-release.sh AND the VO5C admission hook (both run from the CANDIDATE tree,
# so an OLD executor on `current` still reaches this before any migration).
billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed() {
  local release_dir=${1:-} requested_sha=${2:-${SYNQDRIVE_REQUESTED_DEPLOY_SHA:-}}
  local armed=0 pending_line pending=0 pending_out rc=0

  if billing_pricebook_cutover_first_cutover_armed; then armed=1; fi

  pending_out="$(billing_pricebook_cutover_pending_billing_migrations "$release_dir" 2>&1)" || rc=$?
  if [[ "$rc" -ne 0 ]]; then
    printf '%s\n' "$pending_out" >&2
    echo "BILLING_CUTOVER_ROLLING=FORBIDDEN reason=cannot_determine_pending_migrations (fail-closed)" >&2
    return "${BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT}"
  fi
  while IFS= read -r pending_line; do
    echo "$pending_line"
    if [[ "$pending_line" =~ ^BILLING_CUTOVER_PENDING_BILLING_MIGRATIONS=([0-9]+)$ ]]; then
      pending="${BASH_REMATCH[1]}"
    fi
  done <<<"$pending_out"

  if [[ "$pending" -eq 0 && "$armed" -eq 0 ]]; then
    echo "BILLING_CUTOVER_ROLLING=ALLOWED"
    return 0
  fi

  if [[ "${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING:-0}" == "1" ]] \
    && billing_pricebook_cutover_window_authorized "$requested_sha"; then
    echo "BILLING_CUTOVER_WINDOW=AUTHORIZED sha=${requested_sha:0:12} pending=${pending} (no-rolling migrate/build/boot only)"
    return 0
  fi

  echo "BILLING_CUTOVER_ROLLING=FORBIDDEN reason=pending_billing_p2_p5_migrations count=${pending} first_cutover_armed=${armed}" >&2
  echo "!! ABORT: billing pricebook P2–P5 migrations pending (or first-cutover armed) — legacy/canonical rolling deploy is forbidden (T1)." >&2
  echo "!! Use the hash-verified cutover bootstrap: sudo -n -H /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh full --sha ${requested_sha:-<SHA>}" >&2
  return "${BILLING_CUTOVER_ROLLING_FORBIDDEN_EXIT}"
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
