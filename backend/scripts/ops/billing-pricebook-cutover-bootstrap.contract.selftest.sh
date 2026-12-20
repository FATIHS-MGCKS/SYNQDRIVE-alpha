#!/usr/bin/env bash
# Bootstrap / PM2 principal / legacy-interlock / phase-ordering contract tests.
# Disposable only: temp dirs, fake pm2/ss, no production access, no real nginx (see test/*-nginx-barrier-rehearsal.sh).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${ROOT}/../../.." && pwd)"

fail() { echo "BOOTSTRAP_SELFTEST_FAIL: $*" >&2; exit 1; }
pass() { echo "BOOTSTRAP_SELFTEST_PASS: $*"; }

T="$(mktemp -d)"
FAKE_PIDS=()
cleanup() { for p in "${FAKE_PIDS[@]:-}"; do [[ -n "$p" ]] && kill "$p" 2>/dev/null || true; done; rm -rf "$T"; }
trap cleanup EXIT

export BILLING_CUTOVER_TEST_HARNESS=1
export SYNQDRIVE_SHARED_ROOT="${T}/shared"
export BACKEND_ENV="${T}/backend.env"
export SYNQDRIVE_BILLING_CUTOVER_PM2_HOME="${T}/pm2root"
export SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES="${T}/pm2admin"
export BILLING_CUTOVER_OPS_DIR="$ROOT"
mkdir -p "${T}/bin" "${T}/pm2root" "${T}/pm2admin" "${SYNQDRIVE_SHARED_ROOT}/state/billing-pricebook-cutover"
export PATH="${T}/bin:${PATH}"

# ---- fakes -------------------------------------------------------------------------------------
cat >"${T}/bin/pm2" <<'EOF'
#!/usr/bin/env bash
# fake pm2: state lives in $PM2_HOME/apps.json
f="${PM2_HOME}/apps.json"
case "$1" in
  jlist) cat "$f" 2>/dev/null || echo '[]' ;;
  stop|restart|start)
    st=stopped; [[ "$1" != "stop" ]] && st=online
    node -e '
      const fs=require("fs");const f=process.argv[1];const n=process.argv[2];const st=process.argv[3];
      const a=JSON.parse(fs.readFileSync(f,"utf8"));
      for(const x of a){ if(x.name===n){ x.pm2_env.status=st; x.pid= st==="online"?4242:0; } }
      fs.writeFileSync(f,JSON.stringify(a));' "$f" "$2" "$st"
    [[ "$1" == "stop" ]] && rm -f "${T_PORTS_FILE:-/nonexistent}" || true ;;
  save) : ;;
esac
EOF
chmod +x "${T}/bin/pm2"
cat >"${T}/bin/ss" <<'EOF'
#!/usr/bin/env bash
[[ -f "${T_PORTS_FILE:-/nonexistent}" ]] && cat "$T_PORTS_FILE" || true
EOF
chmod +x "${T}/bin/ss"
export T_PORTS_FILE="${T}/ports"; : >"$T_PORTS_FILE"

sleep 600 & FAKE_PIDS+=("$!")
echo "${FAKE_PIDS[0]}" >"${T}/pm2root/pm2.pid"
sleep 600 & FAKE_PIDS+=("$!")
echo "${FAKE_PIDS[1]}" >"${T}/pm2admin/pm2.pid"

set_apps() { # home status_a status_b
  local home=$1 a=$2 b=$3
  node -e '
    const [home,a,b]=process.argv.slice(1);
    const mk=(n,s)=>({name:n,pid:s==="online"?111:0,pm2_env:{status:s}});
    const arr=[]; if(a!=="-") arr.push(mk("synqdrive",a)); if(b!=="-") arr.push(mk("synqdrive-b",b));
    require("fs").writeFileSync(home+"/apps.json",JSON.stringify(arr));' "$home" "$a" "$b"
}

# shellcheck source=lib/billing-pricebook-cutover.lib.sh
source "${ROOT}/lib/billing-pricebook-cutover.lib.sh"

# ---- 1. PM2 principal ---------------------------------------------------------------------------
set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" online online
set_apps "$SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES" - -
export SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK=1

rc=0; billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 1 ]] || fail "online replicas under root PM2 must FAIL (rc=1), got ${rc}"
pass "root_pm2_online_replicas_fail"

set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" stopped stopped
billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || fail "stopped replicas must PASS"
pass "root_pm2_stopped_replicas_pass"

# Wrong-principal detector: replicas absent from the PM2 home that is queried => HOLD 47 (the operator's own daemon is empty)
set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" - -
rc=0; billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 47 ]] || fail "replicas absent in PM2 home must HOLD 47, got ${rc}"
pass "empty_operator_pm2_is_hold_not_pass"

set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" stopped stopped
set_apps "$SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES" online -
rc=0; billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 1 ]] || fail "replica online under other PM2 principal must FAIL, got ${rc}"
set_apps "$SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES" - -
pass "other_pm2_principal_online_fails"

echo 'LISTEN 0 511 *:3001 *:*' >"$T_PORTS_FILE"
rc=0; billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 1 ]] || fail "listening API port must FAIL, got ${rc}"
: >"$T_PORTS_FILE"
pass "listening_port_fails_even_if_pm2_stopped"

kill "${FAKE_PIDS[0]}"; sleep 0.2
rc=0; billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 47 ]] || fail "dead root PM2 daemon must HOLD 47 (never spawn a daemon), got ${rc}"
sleep 600 & FAKE_PIDS[0]="$!"; echo "${FAKE_PIDS[0]}" >"${T}/pm2root/pm2.pid"
pass "dead_pm2_daemon_is_hold"

# stop_replicas actually stops via the root PM2 home
set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" online online
SYNQDRIVE_BILLING_CUTOVER_STOP_TIMEOUT_SECONDS=5 billing_pricebook_cutover_stop_replicas >/dev/null || fail "stop_replicas must succeed on fake pm2"
billing_pricebook_cutover_assert_replicas_stopped >/dev/null 2>&1 || fail "replicas stopped after stop_replicas"
pass "stop_replicas_uses_root_pm2_home"

# identity: bare operator login (uid != 0) and direct root (no SUDO_USER) are HOLD; sudo -n -H as synqdrive-admin passes
unset SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK
id() { if [[ "${1:-}" == "-u" ]]; then echo "${FAKE_UID:-0}"; else command id "$@"; fi; }
FAKE_UID=1000 SUDO_USER="" billing_pricebook_cutover_assert_operator_identity >/dev/null 2>&1 && fail "operator login uid 1000 must HOLD"
rc=0; FAKE_UID=1000 billing_pricebook_cutover_assert_operator_identity >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "uid 1000 must HOLD 47"
rc=0; FAKE_UID=0 SUDO_USER="" billing_pricebook_cutover_assert_operator_identity >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "direct root must HOLD 47"
rc=0; FAKE_UID=0 SUDO_USER="mallory" billing_pricebook_cutover_assert_operator_identity >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "unauthorized invoker must HOLD 47"
FAKE_UID=0 SUDO_USER="synqdrive-admin" billing_pricebook_cutover_assert_operator_identity >/dev/null 2>&1 || fail "sudo -n -H as synqdrive-admin must PASS"
unset -f id
export SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK=1
pass "identity_requires_root_via_sudo_from_allowed_operator"

# ---- 2. legacy interlock ------------------------------------------------------------------------
SHA_OK="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
REL="${T}/release"; mkdir -p "${REL}/backend/prisma/migrations"
while IFS= read -r m; do m="${m%%#*}"; m="$(echo "$m" | tr -d '[:space:]')"; [[ -n "$m" ]] && mkdir -p "${REL}/backend/prisma/migrations/${m}"; done <"${ROOT}/billing-pricebook-cutover-p2-p5-migrations.manifest"
APPLIED="${T}/applied.txt"; echo "20250101000000_old_migration" >"$APPLIED"
export BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE="$APPLIED"
: >"$BACKEND_ENV"; chmod 600 "$BACKEND_ENV"

rc=0; out="$(billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$SHA_OK" 2>&1)" || rc=$?
[[ "$rc" -eq 43 ]] || fail "pending billing migrations without window must be FORBIDDEN 43, got ${rc}"
grep -q 'billing-cutover-entry.sh' <<<"$out" || fail "forbidden message must point at bootstrap entry"
pass "legacy_path_forbidden_when_pending_and_no_window"

rm -f "$APPLIED"
rc=0; billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$SHA_OK" >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 43 ]] || fail "DB truth unavailable must fail closed 43, got ${rc}"
pass "legacy_path_fail_closed_when_db_unknown"

while IFS= read -r m; do m="${m%%#*}"; m="$(echo "$m" | tr -d '[:space:]')"; [[ -n "$m" ]] && echo "$m"; done <"${ROOT}/billing-pricebook-cutover-p2-p5-migrations.manifest" >"$APPLIED"
billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$SHA_OK" >/dev/null 2>&1 || fail "no pending migrations => canonical rolling allowed"
pass "canonical_rolling_allowed_when_nothing_pending"

echo 'SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=true' >"$BACKEND_ENV"
rc=0; billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$SHA_OK" >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 43 ]] || fail "first-cutover armed flag must forbid rolling, got ${rc}"
: >"$BACKEND_ENV"
pass "first_cutover_armed_forbids_rolling"

# window token: only valid for the executor's descendants with every precondition satisfied
: >"$APPLIED"; echo "20250101000000_old_migration" >"$APPLIED"
MARKER="$(billing_pricebook_cutover_external_barrier_enabled_marker)"
open_window_state() {
  rm -f "$(billing_pricebook_cutover_state_file)" "$MARKER"
  billing_pricebook_cutover_state_set CUTOVER_ID testwin
  billing_pricebook_cutover_state_set CUTOVER_SHA "$SHA_OK"
  billing_pricebook_cutover_state_set WINDOW_EXPIRES_EPOCH "$(( $(date -u +%s) + 3600 ))"
  local p; for p in PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED; do billing_pricebook_cutover_state_mark_phase "$p"; done
  echo "2026-12-20T00:00:00Z" >"$MARKER"
  printf 'BILLING_PRICEBOOK_MUTATIONS_DRAINING=true\n' >"$BACKEND_ENV"
  set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" stopped stopped
  : >"$T_PORTS_FILE"
}
# run interlock as a DESCENDANT of a fake "executor" bash that registers its pid
interlock_as_descendant() { # extra env assignments are inherited
  bash -c '
    source "'"${ROOT}"'/lib/billing-pricebook-cutover.lib.sh"
    billing_pricebook_cutover_state_set WINDOW_EXECUTOR_PID $$
    bash -c "source \"'"${ROOT}"'/lib/billing-pricebook-cutover.lib.sh\"; billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed \"'"$REL"'\" \"'"${1:-$SHA_OK}"'\""
  ' >/dev/null 2>&1
}

open_window_state
SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 interlock_as_descendant || fail "full window + NO_ROLLING must AUTHORIZE"
pass "window_authorizes_no_rolling_migrate_for_executor_descendant"

open_window_state
rc=0; interlock_as_descendant || rc=$?
[[ "$rc" -ne 0 ]] || fail "window without NO_ROLLING=1 must be forbidden (no rolling inside window)"
pass "window_without_no_rolling_forbidden"

open_window_state
rc=0; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 interlock_as_descendant "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" || rc=$?
[[ "$rc" -ne 0 ]] || fail "window for different SHA must be forbidden"
pass "window_sha_bound"

# a process NOT descended from the registered executor (e.g. legacy script run by hand) is refused even with env flag + valid state
open_window_state
billing_pricebook_cutover_state_set WINDOW_EXECUTOR_PID "${FAKE_PIDS[1]}"
rc=0; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$SHA_OK" >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 43 ]] || fail "non-descendant must be forbidden despite NO_ROLLING env, got ${rc}"
pass "env_flag_alone_cannot_bypass_interlock"

for broken in marker env replicas expired phase; do
  open_window_state
  case "$broken" in
    marker) rm -f "$MARKER" ;;
    env) : >"$BACKEND_ENV" ;;
    replicas) set_apps "$SYNQDRIVE_BILLING_CUTOVER_PM2_HOME" online stopped ;;
    expired) billing_pricebook_cutover_state_set WINDOW_EXPIRES_EPOCH "$(( $(date -u +%s) - 5 ))" ;;
    phase) billing_pricebook_cutover_state_set PHASE_DRAIN_WAIT_REMOVED x; grep -v '^PHASE_DRAIN_WAIT=' "$(billing_pricebook_cutover_state_file)" >"${T}/st" && cat "${T}/st" >"$(billing_pricebook_cutover_state_file)" ;;
  esac
  rc=0; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 interlock_as_descendant || rc=$?
  [[ "$rc" -ne 0 ]] || fail "window with broken precondition '${broken}' must be forbidden"
done
pass "window_each_precondition_enforced"

# ---- 3. old executor reaches the interlock via the CANDIDATE admission lib ------------------------
OLD_FIX="${ROOT}/fixtures/vps-deploy-release.production-1f8e091.sh.txt"
[[ -f "$OLD_FIX" ]] || fail "legacy executor fixture missing"
l_src="$(grep -n 'source "${RELEASE_OPS_DIR}/lib/vps-vo5c-deploy-admission.lib.sh"' "$OLD_FIX" | head -1 | cut -d: -f1)"
l_adm="$(grep -n 'vps_vo5c_assert_deploy_target_admitted "\$RELEASE_DIR"' "$OLD_FIX" | head -1 | cut -d: -f1)"
l_mig="$(grep -n 'npm run prisma:migrate:deploy' "$OLD_FIX" | head -1 | cut -d: -f1)"
l_npm="$(grep -n '^npm ci' "$OLD_FIX" | head -1 | cut -d: -f1)"
l_roll="$(grep -n 'vps_replica_rolling_deploy' "$OLD_FIX" | head -1 | cut -d: -f1)"
[[ -n "$l_src" && -n "$l_adm" && -n "$l_mig" && -n "$l_npm" ]] || fail "legacy fixture structure unexpected"
[[ "$l_src" -lt "$l_adm" && "$l_adm" -lt "$l_npm" && "$l_npm" -lt "$l_mig" && "$l_mig" -lt "$l_roll" ]] \
  || fail "legacy executor order must be: source candidate admission lib -> admission -> npm ci -> migrate -> rolling"
pass "legacy_executor_runs_candidate_admission_before_any_build_or_migration"

# simulate the legacy call: candidate admission lib sourced from a candidate release dir
CAND="${T}/candidate"
mkdir -p "${CAND}/backend/scripts/ops/lib" "${CAND}/backend/prisma/migrations"
cp "${ROOT}/lib/billing-pricebook-cutover.lib.sh" "${ROOT}/lib/vps-vo5c-deploy-admission.lib.sh" "${CAND}/backend/scripts/ops/lib/"
cp "${ROOT}/billing-pricebook-cutover-p2-p5-migrations.manifest" "${CAND}/backend/scripts/ops/"
cp -r "${REL}/backend/prisma/migrations/." "${CAND}/backend/prisma/migrations/"
git -C "$CAND" init -q && git -C "$CAND" remote add origin "file:///dev/null/trusted" 2>/dev/null || true
legacy_admission() {
  bash -c '
    set -eu -o pipefail
    vps_vo5c_log() { echo "[vo5c] $*" >&2; }
    vps_vo5c_require_rollback_guard_ready() { return 0; }
    vps_vo5c_is_full_sha() { [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
    vps_vo5c_assert_release_rollback_eligible() { return 0; }
    source "'"${CAND}"'/backend/scripts/ops/lib/vps-vo5c-deploy-admission.lib.sh"
    vps_vo5c_verify_release_git_provenance() { return 0; }
    vps_vo5c_assert_deploy_target_admitted "'"${CAND}"'" "'"${SHA_OK}"'"
  ' 2>&1
}
: >"$BACKEND_ENV"; echo "20250101000000_old_migration" >"$APPLIED"; rm -f "$(billing_pricebook_cutover_state_file)"
rc=0; out="$(legacy_admission)" || rc=$?
[[ "$rc" -ne 0 ]] || fail "legacy admission path must be blocked while billing migrations are pending"
grep -q 'billing_pricebook_cutover_interlock' <<<"$out" || fail "admission must log billing interlock reason"
pass "legacy_admission_hook_blocks_pending_billing_migrations"

while IFS= read -r m; do m="${m%%#*}"; m="$(echo "$m" | tr -d '[:space:]')"; [[ -n "$m" ]] && echo "$m"; done <"${ROOT}/billing-pricebook-cutover-p2-p5-migrations.manifest" >"$APPLIED"
legacy_admission >/dev/null || fail "legacy admission must pass once nothing is pending"
pass "legacy_admission_hook_allows_after_cutover"

# ---- 4. phase ordering (executor refuses out-of-order phases) -----------------------------------
EXEC="${ROOT}/vps-billing-pricebook-cutover-release.sh"
rm -f "$(billing_pricebook_cutover_state_file)"
for ph in barrier-on drain-flag drain-wait contain migrate promote finish; do
  rc=0; bash "$EXEC" "$ph" >/dev/null 2>&1 || rc=$?
  [[ "$rc" -ne 0 ]] || fail "phase ${ph} without state must be refused"
done
pass "phases_refused_without_state"

rc=0; bash "$EXEC" begin --sha "$SHA_OK" >/dev/null 2>&1 || rc=$?
[[ "$rc" -ne 0 ]] || fail "begin without --ack YES must be refused"
rc=0; bash "$EXEC" full --sha "short" --ack YES >/dev/null 2>&1 || rc=$?
[[ "$rc" -ne 0 ]] || fail "invalid sha must be refused"
pass "begin_requires_ack_and_valid_sha"

billing_pricebook_cutover_state_set CUTOVER_ID order
billing_pricebook_cutover_state_set CUTOVER_SHA "$SHA_OK"
billing_pricebook_cutover_state_mark_phase PREFLIGHT; billing_pricebook_cutover_state_mark_phase BEGIN
for ph in drain-flag drain-wait contain migrate promote; do
  rc=0; bash "$EXEC" "$ph" >/dev/null 2>&1 || rc=$?
  [[ "$rc" -ne 0 ]] || fail "phase ${ph} must be refused before barrier (state has only BEGIN)"
done
rc=0; bash "$EXEC" contain --sha "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" >/dev/null 2>&1 || rc=$?
[[ "$rc" -ne 0 ]] || fail "sha mismatch against state must be refused"
billing_pricebook_cutover_state_mark_phase BARRIER; billing_pricebook_cutover_state_mark_phase DRAIN_FLAG
for ph in contain migrate promote finish; do
  rc=0; bash "$EXEC" "$ph" >/dev/null 2>&1 || rc=$?
  [[ "$rc" -ne 0 ]] || fail "phase ${ph} must be refused before drain-wait"
done
pass "phase_prerequisites_enforced"

billing_pricebook_cutover_state_mark_phase DRAIN_WAIT; billing_pricebook_cutover_state_mark_phase CONTAINED
billing_pricebook_cutover_state_mark_phase MIGRATE_STARTED
rc=0; bash "$EXEC" migrate >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 47 ]] || fail "migrate re-run after MIGRATE_STARTED must HOLD 47, got ${rc}"
rc=0; bash "$EXEC" abort >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 47 ]] || fail "abort after MIGRATE_STARTED must HOLD 47 (no old code on migrated schema), got ${rc}"
pass "migrate_started_blocks_rerun_and_abort"
rm -f "$(billing_pricebook_cutover_state_file)"

# ---- 5. backend.env helpers ---------------------------------------------------------------------
printf 'FOO=bar\nBILLING_PRICEBOOK_MUTATIONS_DRAINING=false\nSECRET_TOKEN=do-not-print\n' >"$BACKEND_ENV"; chmod 600 "$BACKEND_ENV"
billing_pricebook_cutover_state_set CUTOVER_ID envtest
billing_pricebook_cutover_backend_env_set BILLING_PRICEBOOK_MUTATIONS_DRAINING true
billing_pricebook_cutover_backend_env_set BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS 300
[[ "$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING)" == "true" ]] || fail "env set"
[[ "$(billing_pricebook_cutover_env_get SECRET_TOKEN)" == "do-not-print" ]] || fail "other keys preserved"
[[ "$(stat -c %a "$BACKEND_ENV")" == "600" ]] || fail "backend.env mode preserved"
[[ -f "${BACKEND_ENV}.bak-billing-cutover-envtest" ]] || fail "backup created"
billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING false
billing_pricebook_cutover_backend_env_restore BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS 300
[[ "$(billing_pricebook_cutover_env_get BILLING_PRICEBOOK_MUTATIONS_DRAINING)" == "false" ]] || fail "restore PRESENT key to safe value"
if grep -q 'RETRY_AFTER_SECONDS' "$BACKEND_ENV"; then fail "ABSENT key must be removed on restore"; fi
pass "backend_env_set_restore"
rm -f "$(billing_pricebook_cutover_state_file)"

# ---- 6. hash-verified bootstrap install / tamper detection --------------------------------------
BOOT="${T}/bootroot"
export BILLING_CUTOVER_BOOTSTRAP_ROOT="$BOOT"
mk_staged() { # copies current ops tree (working copy) into a fresh git checkout and commits
  local d=$1
  rm -rf "$d"; mkdir -p "${d}/backend/scripts"
  cp -r "${ROOT}" "${d}/backend/scripts/ops"
  git -C "$d" init -q
  git -C "$d" -c user.email=t@t -c user.name=t add -A >/dev/null
  git -C "$d" -c user.email=t@t -c user.name=t commit -q -m fixture
  git -C "$d" rev-parse HEAD
}
install_cmd() { # staged sha crit
  BILLING_CUTOVER_BOOTSTRAP_ROOT="$BOOT" bash "${ROOT}/billing-pricebook-cutover-bootstrap-install.sh" install --staged-dir "$1" --sha "$2" --expect-critical-manifest-sha256 "$3"
}
CRIT_HASH="$(sha256sum "${ROOT}/billing-pricebook-cutover-bootstrap.manifest.sha256" | awk '{print $1}')"

STAGED="${T}/staged1"; SHA1="$(mk_staged "$STAGED")"
rc=0; install_cmd "$STAGED" "$SHA1" "$(printf '0%.0s' {1..64})" >/dev/null 2>&1 || rc=$?
[[ "$rc" -ne 0 ]] || fail "install with wrong owner-authorized critical manifest hash must be refused"
rc=0; install_cmd "$STAGED" "cccccccccccccccccccccccccccccccccccccccc" "$CRIT_HASH" >/dev/null 2>&1 || rc=$?
[[ "$rc" -ne 0 ]] || fail "install with SHA != staged HEAD must be refused"
pass "install_refuses_wrong_hash_or_sha"

install_cmd "$STAGED" "$SHA1" "$CRIT_HASH" >/dev/null || fail "install must succeed on pristine staged tree"
BOOT_ENTRY="${BOOT}/bin/billing-cutover-entry.sh"
bash "$BOOT_ENTRY" --self-check | grep -q "BILLING_CUTOVER_BOOTSTRAP=VERIFIED sha=${SHA1}" || fail "self-check must verify installed bootstrap"
[[ ! -e "$STAGED" ]] || fail "staged dir must be moved into trees/"
[[ "$(sed -n 's/^BOOTSTRAP_SHA=//p' "${BOOT}/PIN.env")" == "$SHA1" ]] || fail "PIN sha"
pass "install_and_self_check"

# installation is independent of /opt/synqdrive/current
if grep -q '/opt/synqdrive/current' "${BOOT}/bin/billing-cutover-entry.sh"; then fail "entry must not reference /opt/synqdrive/current"; fi
if grep -q '/opt/synqdrive/current/backend/scripts/ops' "${ROOT}/vps-billing-pricebook-cutover-release.sh"; then fail "executor must not execute scripts from /opt/synqdrive/current ops"; fi
pass "bootstrap_independent_of_current_release"

TREE="${BOOT}/trees/${SHA1}"
tamper_expect_fail() { # description command...
  local desc=$1; shift
  rc=0; bash "$BOOT_ENTRY" --self-check >/dev/null 2>&1 && true; "$@"
  rc=0; bash "$BOOT_ENTRY" --self-check >/dev/null 2>&1 || rc=$?
  [[ "$rc" -eq 45 ]] || fail "tamper (${desc}) must fail self-check with 45, got ${rc}"
}
cp -p "${TREE}/backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh" "${T}/lib.orig"
tamper_expect_fail "critical file modified" bash -c "echo '# x' >> '${TREE}/backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh'"
cp -p "${T}/lib.orig" "${TREE}/backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh"
bash "$BOOT_ENTRY" --self-check >/dev/null || fail "restoring file must re-verify"
tamper_expect_fail "untracked file added" bash -c "echo 'echo pwned' > '${TREE}/backend/scripts/ops/evil.sh'"
rm -f "${TREE}/backend/scripts/ops/evil.sh"
tamper_expect_fail "non-critical tracked file modified" bash -c "echo '# x' >> '${TREE}/backend/scripts/ops/deploy-ci-gate.mjs'"
git -C "$TREE" checkout -q -- backend/scripts/ops/deploy-ci-gate.mjs
cp -p "$BOOT_ENTRY" "${T}/entry.orig"
tamper_expect_fail "installed entry modified" bash -c "echo '# x' >> '${BOOT_ENTRY}'"
cp -p "${T}/entry.orig" "$BOOT_ENTRY"
cp -p "${BOOT}/PIN.env" "${T}/pin.orig"
tamper_expect_fail "pin tree hash modified" sed -i 's/^TREE_MANIFEST_SHA256=.*/TREE_MANIFEST_SHA256='"$(printf '1%.0s' {1..64})"'/' "${BOOT}/PIN.env"
cp -p "${T}/pin.orig" "${BOOT}/PIN.env"
bash "$BOOT_ENTRY" --self-check >/dev/null || fail "restored bootstrap must verify again"
pass "tamper_detection_critical_noncritical_untracked_entry_pin"

# entry refuses to run a subcommand when verification fails
echo '# x' >> "${TREE}/backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh"
rc=0; bash "$BOOT_ENTRY" status >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 45 ]] || fail "entry must not exec executor when tree is tampered, got ${rc}"
cp -p "${T}/lib.orig" "${TREE}/backend/scripts/ops/lib/billing-pricebook-cutover.lib.sh"
pass "entry_refuses_exec_on_tamper"

# entry unsets caller-controlled overrides outside the harness
grep -q 'unset BILLING_CUTOVER_TEST_HARNESS' "${ROOT}/billing-pricebook-cutover-entry.sh" || fail "entry must scrub harness env in production mode"
pass "entry_scrubs_overrides"

BILLING_CUTOVER_BOOTSTRAP_ROOT="$BOOT" bash "${ROOT}/billing-pricebook-cutover-bootstrap-install.sh" uninstall >/dev/null || fail "uninstall"
[[ ! -d "$BOOT" ]] || fail "uninstall removes bootstrap root"
pass "uninstall_clean"

echo "ALL_BILLING_CUTOVER_BOOTSTRAP_CONTRACT_SELFTEST_PASS"
